import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { CalendarOff, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Loading, StateCard } from "@/components/clinic";
import { ClosedDaysSection } from "@/components/admin-closed-days";
import { AffectedList, BlockDialog, blockDraft, type BlockDraft } from "@/components/admin-shared";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  dbMessage,
  fetchBlocks,
  fetchFutureAppts,
  fetchHours,
  outsideDate,
  outsideWeekly,
  type AdminAppt,
} from "@/lib/admin";
import { addDays, dayNames, fmtDate, fmtDay, fmtTime, toMin, todayIl } from "@/lib/time";

export const Route = createFileRoute("/_authenticated/admin/hours")({ component: Hours });
type R = { start: string; end: string };
type DayDraft = { closed: boolean; ranges: R[] };
const hm = (t: string) => t.slice(0, 5);
function validate(ranges: R[]): string | null {
  const sorted = [...ranges].sort((a, b) => a.start.localeCompare(b.start));
  for (const [i, r] of sorted.entries()) {
    if (!r.start || !r.end || r.end <= r.start)
      return "בכל טווח שעת הסיום צריכה להיות אחרי שעת ההתחלה";
    const prev = sorted[i - 1];
    if (prev && prev.end > r.start) return "יש טווחי שעות חופפים";
  }
  return ranges.length ? null : "הוסיפי טווח שעות אחד לפחות";
}
const mins = (ranges: R[]) => ranges.map((r) => ({ start: toMin(r.start), end: toMin(r.end) }));

/** A new range starts where the last one ends, so it never overlaps by default. */
const LAST = 23 * 60 + 45;
const lastEnd = (ranges: R[]) => Math.max(0, ...ranges.map((r) => toMin(r.end || "0:0")));
function nextRange(ranges: R[]): R {
  const start = lastEnd(ranges),
    f = (m: number) =>
      `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return { start: f(start), end: f(Math.min(start + 120, LAST)) };
}

function RangesEditor({
  id,
  ranges,
  onChange,
}: {
  id: string;
  ranges: R[];
  onChange: (r: R[]) => void;
}) {
  return (
    <div className="ranges">
      {ranges.map((r, i) => (
        <div key={i} className="range-row" role="group" aria-label={`טווח ${i + 1}`}>
          <label className="sr-only" htmlFor={`${id}-s${i}`}>
            משעה
          </label>
          <input
            id={`${id}-s${i}`}
            className="field-input"
            type="time"
            step={900}
            value={r.start}
            onChange={(e) =>
              onChange(ranges.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))
            }
          />
          <span aria-hidden="true">עד</span>
          <label className="sr-only" htmlFor={`${id}-e${i}`}>
            עד שעה
          </label>
          <input
            id={`${id}-e${i}`}
            className="field-input"
            type="time"
            step={900}
            value={r.end}
            onChange={(e) =>
              onChange(ranges.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))
            }
          />
          {ranges.length > 1 && (
            <button
              className="icon-btn danger"
              type="button"
              aria-label={`מחיקת טווח ${i + 1}`}
              onClick={() => onChange(ranges.filter((_, j) => j !== i))}
            >
              <Trash2 size={18} />
            </button>
          )}
        </div>
      ))}
      <button
        className="text-link"
        type="button"
        disabled={lastEnd(ranges) >= LAST}
        onClick={() => onChange([...ranges, nextRange(ranges)])}
      >
        <Plus size={16} />
        טווח נוסף (למשל ערב)
      </button>
    </div>
  );
}

function Hours() {
  const qc = useQueryClient();
  const hoursQ = useQuery({ queryKey: ["admin", "hours"], queryFn: fetchHours });
  const blocksQ = useQuery({
    queryKey: ["admin", "blocks", "upcoming"],
    queryFn: () =>
      fetchBlocks(new Date().toISOString(), new Date(Date.now() + 400 * 86400000).toISOString()),
  });
  const [days, setDays] = useState<DayDraft[] | null>(null);
  const [warn, setWarn] = useState<{ key: string; items: AdminAppt[] } | null>(null);
  const [error, setError] = useState<{ key: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [block, setBlock] = useState<BlockDraft | null>(null);
  const [sp, setSp] = useState<{ date: string; closed: boolean; ranges: R[] }>({
    date: "",
    closed: true,
    ranges: [{ start: "09:00", end: "13:00" }],
  });
  useEffect(() => {
    if (!hoursQ.data) return;
    setDays(
      Array.from({ length: 7 }, (_, d) => {
        const rows = hoursQ.data.hours.filter((h) => h.day_of_week === d);
        return {
          closed: !rows.some((r) => r.is_working),
          ranges: rows.length
            ? rows.map((r) => ({ start: hm(r.start_time), end: hm(r.end_time) }))
            : [{ start: "09:00", end: "18:00" }],
        };
      }),
    );
  }, [hoursQ.data]);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin"] });
    void qc.invalidateQueries({ queryKey: ["hours"] });
    void qc.invalidateQueries({ queryKey: ["busy"] });
  };
  const setDay = (d: number, next: DayDraft) => {
    setDays((p) => p?.map((x, i) => (i === d ? next : x)) ?? null);
    setWarn(null);
    setError(null);
  };

  async function saveDay(d: number) {
    const draft = days?.[d];
    if (!draft || busy) return;
    const key = `day-${d}`;
    const bad = validate(draft.ranges);
    if (bad) {
      setError({ key, text: bad });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (warn?.key !== key) {
        const hit = outsideWeekly(
          await fetchFutureAppts(),
          d,
          draft.closed ? [] : mins(draft.ranges),
          hoursQ.data?.special ?? [],
        );
        if (hit.length) {
          setWarn({ key, items: hit });
          setBusy(false);
          return;
        }
      }
      const { error: err } = await supabase.rpc("set_day_hours", {
        p_day: d,
        p_ranges: draft.ranges,
        p_closed: draft.closed,
      });
      if (err) throw err;
      toast.success(`שעות יום ${dayNames[d]} נשמרו`);
      setWarn(null);
      refresh();
    } catch (err) {
      setError({ key, text: dbMessage(err as { code?: string; message: string }) });
    }
    setBusy(false);
  }
  async function saveSpecial() {
    if (busy) return;
    const key = "special";
    if (!sp.date) {
      setError({ key, text: "בחרי תאריך" });
      return;
    }
    const bad = sp.closed ? null : validate(sp.ranges);
    if (bad) {
      setError({ key, text: bad });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (warn?.key !== key) {
        const hit = outsideDate(
          await fetchFutureAppts(),
          sp.date,
          sp.closed ? [] : mins(sp.ranges),
        );
        if (hit.length) {
          setWarn({ key, items: hit });
          setBusy(false);
          return;
        }
      }
      const { error: err } = await supabase.rpc("set_special_hours", {
        p_date: sp.date,
        p_ranges: sp.closed ? [] : sp.ranges,
        p_closed: sp.closed,
      });
      if (err) throw err;
      toast.success("השעות המיוחדות נשמרו");
      setWarn(null);
      setSp((p) => ({ ...p, date: "" }));
      refresh();
    } catch (err) {
      setError({ key, text: dbMessage(err as { code?: string; message: string }) });
    }
    setBusy(false);
  }
  async function removeSpecial(date: string) {
    const { error: err } = await supabase.rpc("set_special_hours", {
      p_date: date,
      p_ranges: [],
      p_closed: false,
    });
    if (err) toast.error(dbMessage(err));
    else {
      toast.success("השעות המיוחדות הוסרו, חוזרות השעות השבועיות");
      refresh();
    }
  }

  if (hoursQ.isPending || !days)
    return (
      <div className="admin-page">
        <h1>זמינות</h1>
        {hoursQ.isError ? (
          <StateCard
            title="לא הצלחנו לטעון את השעות"
            action={
              <button className="primary" onClick={() => void hoursQ.refetch()}>
                לנסות שוב
              </button>
            }
          />
        ) : (
          <Loading rows={7} />
        )}
      </div>
    );
  const specialDates = [
    ...new Set((hoursQ.data?.special ?? []).filter((s) => s.date >= todayIl()).map((s) => s.date)),
  ];
  const today = todayIl();
  return (
    <div className="admin-page">
      <div className="admin-head">
        <h1>זמינות</h1>
      </div>
      <section className="admin-section">
        <h2>שעות שבועיות</h2>
        <p className="admin-note">
          אפשר כמה טווחים ביום. ההפסקה שבין הטווחים אינה פתוחה לתורים. כל יום נשמר בנפרד.
        </p>
        <ul className="hours-list">
          {days.map((d, i) => (
            <li key={i}>
              <div className="hours-day">
                <label className="switch-label">
                  <span dir="ltr">
                    <Switch
                      checked={!d.closed}
                      onCheckedChange={(v) => setDay(i, { ...d, closed: !v })}
                      aria-label={`יום ${dayNames[i]} פתוח`}
                    />
                  </span>
                  <strong>{dayNames[i]}</strong>
                </label>
                <span>{d.closed ? "סגור" : "פתוח"}</span>
              </div>
              {!d.closed && (
                <RangesEditor
                  id={`d${i}`}
                  ranges={d.ranges}
                  onChange={(r) => setDay(i, { ...d, ranges: r })}
                />
              )}
              <div className="row-actions">
                <label className="sr-only" htmlFor={`copy-${i}`}>
                  העתקת שעות מיום אחר
                </label>
                <select
                  id={`copy-${i}`}
                  className="field-input copy-select"
                  value=""
                  onChange={(e) => {
                    const src = days[Number(e.target.value)];
                    if (src)
                      setDay(i, { closed: src.closed, ranges: src.ranges.map((r) => ({ ...r })) });
                  }}
                >
                  <option value="">העתקה מיום…</option>
                  {dayNames.map((n, j) =>
                    j === i ? null : (
                      <option key={j} value={j}>
                        {n}
                      </option>
                    ),
                  )}
                </select>
                <button className="secondary" disabled={busy} onClick={() => void saveDay(i)}>
                  {warn?.key === `day-${i}` ? "שמירה בכל זאת" : "שמירה"}
                </button>
              </div>
              {error?.key === `day-${i}` && (
                <p role="alert" className="notice-error">
                  {error.text}
                </p>
              )}
              {warn?.key === `day-${i}` && (
                <AffectedList items={warn.items} title="תורים קיימים שיישארו מחוץ לשעות החדשות:" />
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="admin-section">
        <h2>שעות מיוחדות לתאריך</h2>
        <p className="admin-note">
          פתיחה ביום סגור, הארכה, קיצור או סגירה. בתאריך הזה השעות המיוחדות מחליפות את השעות
          השבועיות.
        </p>
        {specialDates.length ? (
          <ul className="manage-list">
            {specialDates.map((date) => {
              const rows = (hoursQ.data?.special ?? []).filter((s) => s.date === date);
              const open = rows.filter((r) => r.is_working);
              return (
                <li key={date}>
                  <div className="manage-main">
                    <strong>{fmtDay(date)}</strong>
                    <span>
                      {open.length
                        ? open.map((r) => `${hm(r.start_time)}–${hm(r.end_time)}`).join(", ")
                        : "סגור"}
                    </span>
                  </div>
                  <div className="manage-actions">
                    <button
                      className="icon-btn danger"
                      aria-label={`הסרת השעות המיוחדות של ${fmtDay(date)}`}
                      onClick={() => void removeSpecial(date)}
                    >
                      <Trash2 size={19} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted-center">אין שעות מיוחדות קרובות.</p>
        )}
        <div className="form-card compact">
          <div className="field">
            <label htmlFor="sp-date">תאריך</label>
            <input
              id="sp-date"
              className="field-input"
              type="date"
              min={today}
              value={sp.date}
              onChange={(e) => {
                setSp((p) => ({ ...p, date: e.target.value }));
                setWarn(null);
              }}
            />
          </div>
          <label className="switch-label">
            <span dir="ltr">
              <Switch
                checked={!sp.closed}
                onCheckedChange={(v) => {
                  setSp((p) => ({ ...p, closed: !v }));
                  setWarn(null);
                }}
                aria-label="הקליניקה פתוחה בתאריך הזה"
              />
            </span>
            <span>{sp.closed ? "סגור בתאריך הזה" : "פתוח בשעות האלה"}</span>
          </label>
          {!sp.closed && (
            <RangesEditor
              id="sp"
              ranges={sp.ranges}
              onChange={(r) => {
                setSp((p) => ({ ...p, ranges: r }));
                setWarn(null);
              }}
            />
          )}
          <button className="primary" disabled={busy} onClick={() => void saveSpecial()}>
            {warn?.key === "special" ? "שמירה בכל זאת" : "שמירת שעות מיוחדות"}
          </button>
          {error?.key === "special" && (
            <p role="alert" className="notice-error">
              {error.text}
            </p>
          )}
          {warn?.key === "special" && (
            <AffectedList items={warn.items} title="תורים קיימים שיישארו מחוץ לשעות בתאריך הזה:" />
          )}
        </div>
      </section>

      <ClosedDaysSection />

      <section className="admin-section">
        <div className="admin-head">
          <h2>חסימות וחופשות</h2>
          <button
            className="secondary"
            onClick={() =>
              setBlock({
                startDate: today,
                startTime: "09:00",
                endDate: addDays(today, 0),
                endTime: "10:00",
                allDay: true,
                reason: "",
              })
            }
          >
            <Plus size={17} />
            חסימה חדשה
          </button>
        </div>
        {blocksQ.isPending ? (
          <Loading rows={2} />
        ) : blocksQ.isError ? (
          <StateCard
            title="לא הצלחנו לטעון את החסימות"
            action={
              <button className="primary" onClick={() => void blocksQ.refetch()}>
                לנסות שוב
              </button>
            }
          />
        ) : !blocksQ.data.length ? (
          <div className="empty-note">
            <CalendarOff size={26} aria-hidden="true" />
            <p>אין חסימות קרובות.</p>
          </div>
        ) : (
          <ul className="manage-list">
            {blocksQ.data.map((b) => (
              <li key={b.id}>
                <div className="manage-main">
                  <strong>
                    {fmtDate(b.start_datetime)} <bdi>{fmtTime(b.start_datetime)}</bdi> –{" "}
                    {fmtDate(b.end_datetime)} <bdi>{fmtTime(b.end_datetime)}</bdi>
                  </strong>
                  <span>{b.reason ?? "ללא סיבה"}</span>
                </div>
                <div className="manage-actions">
                  <button
                    className="icon-btn"
                    aria-label="עריכה או מחיקה של החסימה"
                    onClick={() => setBlock(blockDraft(b))}
                  >
                    <Pencil size={19} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {block && <BlockDialog initial={block} onClose={() => setBlock(null)} />}
    </div>
  );
}
