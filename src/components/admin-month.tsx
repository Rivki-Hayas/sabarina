// Availability a month at a time: pick dates on the calendar and give them their own hours.
import { ChevronLeft, ChevronRight, Moon, Star, Sun } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { hm, mins, RangesEditor, validate, type R } from "@/components/admin-ranges";
import { AffectedList } from "@/components/admin-shared";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { dbMessage, fetchFutureAppts, outsideDate, type AdminAppt } from "@/lib/admin";
import type { ClosedDay } from "@/lib/closed-days";
import {
  addDays,
  dayNames,
  dayOfWeek,
  fmtDay,
  showReason,
  motzashNote,
  isClosedDate,
  todayIl,
  windowsFor,
  fmtMin,
  type HoursRow,
  type SpecialRow,
} from "@/lib/time";

const monthName = new Intl.DateTimeFormat("he-IL", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const firstOfMonth = (offset: number) => {
  const [y = 1970, m = 1] = todayIl().split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + offset, 1));
};

export function MonthAvailability({
  hours,
  special,
  closed,
  onSaved,
}: {
  hours: HoursRow[];
  special: SpecialRow[];
  closed: ClosedDay[];
  onSaved: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState(true);
  const [ranges, setRanges] = useState<R[]>([{ start: "09:00", end: "18:00" }]);
  const [warn, setWarn] = useState<{ kind: "save" | "reset"; items: AdminAppt[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const today = todayIl();
  const start = firstOfMonth(offset);
  const first = start.toISOString().slice(0, 10);
  const count = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
  const dates = Array.from({ length: count }, (_, i) => addDays(first, i));
  const editable = (d: string) => d >= today && !isClosedDate(d, closed);
  const info = (date: string) => {
    const shut = isClosedDate(date, closed);
    const windows = windowsFor(date, hours, special, closed);
    return {
      shut,
      windows,
      own: special.some((s) => s.date === date),
      reason: showReason(
        closed.find((c) => c.date === date)?.reason ?? (dayOfWeek(date) === 6 ? "מוצ״ש" : ""),
      ),
    };
  };
  const clear = () => {
    setWarn(null);
    setError(null);
  };
  const toggle = (date: string) => {
    clear();
    if (picked.includes(date)) {
      setPicked(picked.filter((d) => d !== date));
      return;
    }
    // The first chosen date fills the editor with its current hours.
    if (!picked.length) {
      const rows = special.filter((s) => s.date === date);
      const src = rows.length
        ? rows.filter((s) => s.is_working)
        : hours.filter((h) => h.day_of_week === dayOfWeek(date) && h.is_working);
      setOpen(src.length > 0);
      if (!src.length && dayOfWeek(date) === 6) setRanges([{ start: "17:00", end: "23:00" }]);
      if (src.length) setRanges(src.map((r) => ({ start: hm(r.start_time), end: hm(r.end_time) })));
    }
    setPicked([...picked, date].sort());
  };
  const pickMany = (list: string[]) => {
    clear();
    const all = list.length > 0 && list.every((d) => picked.includes(d));
    setPicked(
      all ? picked.filter((d) => !list.includes(d)) : [...new Set([...picked, ...list])].sort(),
    );
  };

  async function apply(kind: "save" | "reset") {
    if (busy || !picked.length) return;
    const bad = kind === "save" && open ? validate(ranges) : null;
    if (bad) {
      setError(bad);
      return;
    }
    setBusy(true);
    setError(null);
    let done = 0;
    try {
      if (warn?.kind !== kind) {
        const appts = await fetchFutureAppts();
        const hit = picked.flatMap((date) => {
          const next =
            kind === "reset" ? windowsFor(date, hours, [], closed) : open ? mins(ranges) : [];
          return outsideDate(appts, date, next);
        });
        if (hit.length) {
          setWarn({ kind, items: hit });
          setBusy(false);
          return;
        }
      }
      for (const date of picked) {
        const { error: err } = await supabase.rpc("set_special_hours", {
          p_date: date,
          p_ranges: kind === "save" && open ? ranges : [],
          p_closed: kind === "save" && !open,
        });
        if (err) throw err;
        done++;
      }
      toast.success(kind === "reset" ? "חזרנו לשעות הקבועות" : `השעות נשמרו ל-${done} ימים`);
      setPicked([]);
      setWarn(null);
    } catch (err) {
      setError(
        `${done ? `נשמרו ${done} מתוך ${picked.length} ימים. ` : ""}${dbMessage(
          err as { code?: string; message: string },
        )}`,
      );
    }
    if (done) onSaved();
    setBusy(false);
  }

  return (
    <section className="admin-section month" aria-label="זמינות לפי חודש">
      <p className="admin-note">
        לוחצים על תאריכים (או על שם של יום כדי לבחור את כולם), קובעים שעות ושומרים. מוצ״ש וחגים
        נפתחים בהמשך העמוד.
      </p>
      <div className="cal-period month-nav">
        <button
          className="icon-btn"
          aria-label="החודש הקודם"
          disabled={offset === 0}
          onClick={() => setOffset(offset - 1)}
        >
          <ChevronRight size={20} />
        </button>
        <h2>{monthName.format(start)}</h2>
        <button
          className="icon-btn"
          aria-label="החודש הבא"
          disabled={offset >= 11}
          onClick={() => setOffset(offset + 1)}
        >
          <ChevronLeft size={20} />
        </button>
      </div>
      <button className="text-link month-all" onClick={() => pickMany(dates.filter(editable))}>
        בחירת כל החודש
      </button>
      <div className="month-grid">
        {dayNames.map((n, i) => (
          <button
            key={n}
            className="month-weekday"
            aria-label={`בחירת כל ימי ${n} בחודש`}
            onClick={() => pickMany(dates.filter((d) => dayOfWeek(d) === i && editable(d)))}
          >
            {n}
          </button>
        ))}
        {Array.from({ length: dayOfWeek(first) }, (_, i) => (
          <span key={`gap-${i}`} />
        ))}
        {dates.map((date) => {
          const d = info(date);
          const isOpen = d.windows.length > 0;
          const text = d.shut
            ? d.reason
            : isOpen
              ? d.windows.map((w) => `${fmtMin(w.start)}–${fmtMin(w.end)}`)
              : "סגור";
          return (
            <button
              key={date}
              className={`month-day ${isOpen ? "open" : "off"} ${d.own ? "own" : ""}`}
              disabled={!editable(date)}
              aria-pressed={picked.includes(date)}
              aria-label={`${fmtDay(date)}: ${Array.isArray(text) ? text.join(", ") : text}`}
              onClick={() => toggle(date)}
            >
              <strong>{Number(date.slice(8))}</strong>
              {d.own ? <Star size={13} /> : isOpen ? <Sun size={13} /> : <Moon size={13} />}
              <span className="month-hours">
                {Array.isArray(text) ? (
                  text.map((t) => <bdi key={t}>{t}</bdi>)
                ) : (
                  <span>{text}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <p className="field-hint month-legend">
        <Star size={13} aria-hidden="true" /> שעות מיוחדות לתאריך
      </p>
      {picked.length > 0 && (
        <div className="form-card compact month-editor">
          <h3>
            {picked.length === 1 && picked[0] ? fmtDay(picked[0]) : `${picked.length} ימים נבחרו`}
          </h3>
          {picked.length === 1 && picked[0] && motzashNote(picked[0], closed) && (
            <p className="admin-note">{motzashNote(picked[0], closed)}</p>
          )}
          <label className="switch-label">
            <span dir="ltr">
              <Switch
                checked={open}
                onCheckedChange={(v) => {
                  setOpen(v);
                  clear();
                }}
                aria-label="פתוח בתאריכים שנבחרו"
              />
            </span>
            <span>{open ? "פתוח בשעות האלה" : "סגור"}</span>
          </label>
          {open && (
            <RangesEditor
              id="month"
              ranges={ranges}
              onChange={(r) => {
                setRanges(r);
                clear();
              }}
            />
          )}
          <button className="primary" disabled={busy} onClick={() => void apply("save")}>
            {warn?.kind === "save" ? "שמירה בכל זאת" : "שמירה"}
          </button>
          <button className="secondary" disabled={busy} onClick={() => void apply("reset")}>
            {warn?.kind === "reset" ? "להחזיר בכל זאת" : "חזרה לשעות הקבועות"}
          </button>
          <button
            className="text-link"
            onClick={() => {
              setPicked([]);
              clear();
            }}
          >
            ביטול הבחירה
          </button>
          {error && (
            <p role="alert" className="notice-error">
              {error}
            </p>
          )}
          {warn && (
            <AffectedList items={warn.items} title="תורים קיימים שיישארו מחוץ לשעות החדשות:" />
          )}
        </div>
      )}
    </section>
  );
}
