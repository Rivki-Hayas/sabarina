import { uiScale } from "@/lib/ui-scale";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Ban, Phone, Plus } from "lucide-react";
import { minOn, type AdminAppt, type Block } from "@/lib/admin";
import {
  addDays,
  fmtDay,
  fmtMin,
  fmtTime,
  ilParts,
  todayIl,
  zonedToUtc,
  type Range,
} from "@/lib/time";

type Bounds = { start: number; end: number };
type DayActions = {
  onFree: (date: string, minutes: number) => void;
  onAppt: (a: AdminAppt) => void;
  onBlock: (b: Block) => void;
  onDrop: (a: AdminAppt, date: string, minutes: number) => void;
};
type CalendarData = {
  dates: string[];
  appts: AdminAppt[];
  blocks: Block[];
  windowsOf: (date: string) => Range[];
  closedReason: (date: string) => string | null;
};

const weekday = new Intl.DateTimeFormat("he-IL", { timeZone: "UTC", weekday: "short" });
const weekdayName = (date: string) =>
  weekday.format(new Date(`${date}T12:00:00Z`)).replace("שבת", "מוצ״ש");
const dayNumber = (date: string) => Number(date.slice(8));
const apptsOn = (appts: AdminAppt[], date: string) =>
  appts.filter((a) => ilParts(a.start_time).date === date);
const countLabel = (n: number) => (n === 1 ? "תור אחד" : `${n} תורים`);

/** The current instant, refreshed every minute, for the "now" line and for dimming what has passed. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

/** Hour grid: a single day, or the seven days of a week side by side. */
export function CalendarGrid({
  dates,
  appts,
  blocks,
  windowsOf,
  closedReason,
  bounds,
  onPickDay,
  ...actions
}: CalendarData & DayActions & { bounds: Bounds; onPickDay: (date: string) => void }) {
  const now = useNow();
  const today = todayIl(now);
  const week = dates.length > 1;
  const px = week ? 1.25 : 1.8; // pixels per minute
  const height = (bounds.end - bounds.start) * px;
  // A closed day with nothing on it needs less room than a working one.
  const columns = `56px ${dates
    .map((d) =>
      week && closedReason(d) && !apptsOn(appts, d).length ? "minmax(0,.6fr)" : "minmax(0,1fr)",
    )
    .join(" ")}`;
  const hours = Array.from({ length: (bounds.end - bounds.start) / 60 + 1 }, (_, i) => i);
  return (
    <div className={`cal ${week ? "week" : "day"}`}>
      {week && (
        <div className="cal-head" style={{ gridTemplateColumns: columns }}>
          <span />
          {dates.map((d) => {
            const n = apptsOn(appts, d).length;
            const closed = closedReason(d);
            return (
              <button
                key={d}
                className={`cal-day ${d === today ? "today" : ""} ${closed ? "off" : ""}`}
                onClick={() => onPickDay(d)}
                aria-label={`${fmtDay(d)}, ${n ? countLabel(n) : (closed ?? "אין תורים")}. לתצוגת היום`}
              >
                <span>{weekdayName(d)}</span>
                <strong>{dayNumber(d)}</strong>
                <small>{n ? countLabel(n) : (closed ?? "פנוי")}</small>
              </button>
            );
          })}
        </div>
      )}
      <div className="cal-body" style={{ gridTemplateColumns: columns }}>
        <div className="cal-gutter" style={{ height }} aria-hidden="true">
          {hours.map((i) => (
            <span key={i} style={{ top: i * 60 * px }}>
              {fmtMin(bounds.start + i * 60)}
            </span>
          ))}
        </div>
        {dates.map((d) => (
          <DayColumn
            key={d}
            date={d}
            bounds={bounds}
            px={px}
            now={now}
            appts={appts}
            blocks={blocks}
            windows={windowsOf(d)}
            {...actions}
          />
        ))}
      </div>
    </div>
  );
}

function DayColumn({
  date,
  bounds: { start, end },
  px,
  now,
  appts,
  blocks,
  windows,
  onFree,
  onAppt,
  onBlock,
  onDrop,
}: DayActions & {
  date: string;
  bounds: Bounds;
  px: number;
  now: number;
  appts: AdminAppt[];
  blocks: Block[];
  windows: Range[];
}) {
  const dayStart = zonedToUtc(date, 0).getTime(),
    dayEnd = zonedToUtc(addDays(date, 1), 0).getTime();
  const on = <T,>(items: T[], s: (x: T) => string, e: (x: T) => string) =>
    items
      .filter((x) => Date.parse(s(x)) < dayEnd && Date.parse(e(x)) > dayStart)
      .map((x) => ({ x, s: minOn(Date.parse(s(x)), date), e: minOn(Date.parse(e(x)), date) }));
  const A = on(
      appts,
      (a) => a.start_time,
      (a) => a.end_time,
    ),
    B = on(
      blocks,
      (b) => b.start_datetime,
      (b) => b.end_datetime,
    );
  const taken = [...A, ...B].map((i) => ({ s: i.s, e: i.e })).sort((a, b) => a.s - b.s);
  const gaps: Range[] = [];
  for (const w of windows) {
    let cur = w.start;
    for (const t of taken) {
      if (t.e <= cur || t.s >= w.end) continue;
      if (t.s - cur >= 15) gaps.push({ start: cur, end: t.s });
      cur = Math.max(cur, t.e);
    }
    if (w.end - cur >= 15) gaps.push({ start: cur, end: w.end });
  }
  const closed: Range[] = [];
  {
    let cur = start;
    for (const w of windows) {
      if (w.start > cur) closed.push({ start: cur, end: w.start });
      cur = Math.max(cur, w.end);
    }
    if (cur < end) closed.push({ start: cur, end });
  }
  const box = (s: number, e: number) => ({
    top: (Math.max(s, start) - start) * px,
    height: Math.max(20, (Math.min(e, end) - Math.max(s, start)) * px),
  });
  const clock = ilParts(now);
  return (
    <div className="day-col" style={{ height: (end - start) * px }}>
      {Array.from({ length: (end - start) / 60 }, (_, i) => (
        <span key={i} className="hour-line" style={{ top: i * 60 * px, height: 60 * px }} />
      ))}
      {closed.map((c) => (
        <div key={c.start} className="closed" style={box(c.start, c.end)} />
      ))}
      {gaps.map((g) => (
        <button
          key={g.start}
          className="free"
          style={box(g.start, g.end)}
          // A click picks the quarter hour under the pointer; the keyboard picks the start of the gap.
          onClick={(e) => {
            const y = (e.clientY - e.currentTarget.getBoundingClientRect().top) / uiScale();
            const at = e.detail ? g.start + Math.floor(y / px / 15) * 15 : g.start;
            onFree(date, Math.max(g.start, Math.min(g.end - 15, at)));
          }}
          aria-label={`${fmtDay(date)}, פנוי מ-${fmtMin(g.start)} עד ${fmtMin(g.end)}. הוספת תור או חסימה`}
        >
          <span>
            <Plus size={14} aria-hidden="true" />
            <bdi>
              {fmtMin(g.start)}–{fmtMin(g.end)}
            </bdi>
          </span>
        </button>
      ))}
      {B.map(({ x, s, e }) => (
        <button
          key={x.id}
          className="blocked"
          style={box(s, e)}
          onClick={() => onBlock(x)}
          aria-label={`זמן חסום מ-${fmtMin(s)} עד ${fmtMin(e)}${x.reason ? `, ${x.reason}` : ""}. עריכה או מחיקה`}
        >
          <span>
            <Ban size={13} aria-hidden="true" />
            {x.reason || "חסום"}
          </span>
        </button>
      ))}
      {A.map(({ x, s, e }) => (
        <ApptCard
          key={x.id}
          appt={x}
          style={box(s, e)}
          px={px}
          startMin={s}
          past={Date.parse(x.end_time) <= now}
          onOpen={() => onAppt(x)}
          onDrop={(m) => onDrop(x, date, m)}
        />
      ))}
      {clock.date === date && clock.minutes > start && clock.minutes < end && (
        <span
          className="now-line"
          style={{ top: (clock.minutes - start) * px }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

/** Drag with the mouse, or long-press then drag on touch, in 15-minute steps. */
function ApptCard({
  appt,
  style,
  px,
  startMin,
  past,
  onOpen,
  onDrop,
}: {
  appt: AdminAppt;
  style: { top: number; height: number };
  px: number;
  startMin: number;
  past: boolean;
  onOpen: () => void;
  onDrop: (m: number) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ y: number; active: boolean; moved: boolean; timer: number } | null>(null);
  const skipClick = useRef(false);
  const [dy, setDy] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stop = (e: TouchEvent) => {
      if (drag.current?.active) e.preventDefault();
    };
    el.addEventListener("touchmove", stop, { passive: false });
    return () => el.removeEventListener("touchmove", stop);
  }, []);
  const down = (e: RPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const st = { y: e.clientY, active: e.pointerType === "mouse", moved: false, timer: 0 };
    if (!st.active)
      st.timer = window.setTimeout(() => {
        st.active = true;
        setHeld(true);
        navigator.vibrate?.(30);
      }, 450);
    drag.current = st;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: RPointerEvent<HTMLButtonElement>) => {
    const st = drag.current;
    if (!st) return;
    const d = (e.clientY - st.y) / uiScale();
    if (!st.active) {
      if (Math.abs(d) > 8) {
        window.clearTimeout(st.timer);
        drag.current = null;
      }
      return;
    }
    if (Math.abs(d) > 5) st.moved = true;
    if (st.moved) setDy(Math.round(d / px / 15) * 15);
  };
  const up = () => {
    const st = drag.current;
    drag.current = null;
    setHeld(false);
    if (!st) return;
    window.clearTimeout(st.timer);
    if (st.active && st.moved) {
      skipClick.current = true;
      if (dy !== 0) onDrop(Math.max(0, Math.min(1425, startMin + dy)));
    }
    setDy(0);
  };
  // Short appointments have room for one line, longer ones for more.
  const size = style.height < 46 ? "short" : style.height < 70 ? "medium" : "tall";
  return (
    <button
      ref={ref}
      className={`appt ${size} ${past ? "past" : ""} ${held || dy ? "dragging" : ""}`}
      style={{ ...style, transform: dy ? `translateY(${dy * px}px)` : undefined }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={() => {
        if (skipClick.current) {
          skipClick.current = false;
          return;
        }
        onOpen();
      }}
      aria-label={`${appt.customer_name}, ${appt.services?.name ?? ""}, ${fmtTime(appt.start_time)} עד ${fmtTime(appt.end_time)}. פתיחת פרטים`}
    >
      <strong>{appt.customer_name}</strong>
      <span className="appt-time">
        <bdi>
          {dy
            ? fmtMin(Math.max(0, startMin + dy))
            : `${fmtTime(appt.start_time)}–${fmtTime(appt.end_time)}`}
        </bdi>
      </span>
      <span className="appt-service">{appt.services?.name}</span>
    </button>
  );
}

/** One appointment as a row: time, who and what, and a call button. */
export function AgendaAppt({
  appt,
  next,
  onOpen,
}: {
  appt: AdminAppt;
  next?: boolean;
  onOpen: (a: AdminAppt) => void;
}) {
  return (
    <li
      className={`agenda-item ${next ? "next" : ""} ${Date.parse(appt.end_time) <= Date.now() ? "past" : ""}`}
    >
      <button className="agenda-main" onClick={() => onOpen(appt)}>
        <span className="agenda-time">
          <bdi>{fmtTime(appt.start_time)}</bdi>
          <small>
            <bdi>{fmtTime(appt.end_time)}</bdi>
          </small>
        </span>
        <span className="agenda-text">
          <strong>{appt.customer_name}</strong>
          <span>{appt.services?.name}</span>
        </span>
      </button>
      <a
        className="icon-btn"
        href={`tel:${appt.customer_phone}`}
        aria-label={`חיוג אל ${appt.customer_name}`}
      >
        <Phone size={19} />
      </a>
    </li>
  );
}

/** The week as a list, day after day: the phone form of the week view. */
export function WeekAgenda({
  dates,
  appts,
  blocks,
  closedReason,
  onPickDay,
  onAppt,
  onBlock,
  onAdd,
}: Omit<CalendarData, "windowsOf"> & {
  onPickDay: (date: string) => void;
  onAppt: (a: AdminAppt) => void;
  onBlock: (b: Block) => void;
  onAdd: (date: string) => void;
}) {
  const today = todayIl();
  return (
    <div className="week-agenda">
      {dates.map((d) => {
        const list = apptsOn(appts, d);
        const held = blocks.filter((b) => ilParts(b.start_datetime).date === d);
        const closed = closedReason(d);
        return (
          <section key={d} className={`agenda-day ${d === today ? "today" : ""}`}>
            <div className="agenda-head">
              <button onClick={() => onPickDay(d)}>
                <strong>{fmtDay(d)}</strong>
                <span>{list.length ? countLabel(list.length) : (closed ?? "אין תורים")}</span>
              </button>
              {!closed && (
                <button
                  className="icon-btn"
                  onClick={() => onAdd(d)}
                  aria-label={`הוספת תור ב${fmtDay(d)}`}
                >
                  <Plus size={20} />
                </button>
              )}
            </div>
            {(list.length > 0 || held.length > 0) && (
              <ul>
                {list.map((a) => (
                  <AgendaAppt key={a.id} appt={a} onOpen={onAppt} />
                ))}
                {held.map((b) => (
                  <li key={b.id} className="agenda-item held">
                    <button className="agenda-main" onClick={() => onBlock(b)}>
                      <span className="agenda-time">
                        <bdi>{fmtTime(b.start_datetime)}</bdi>
                        <small>
                          <bdi>{fmtTime(b.end_datetime)}</bdi>
                        </small>
                      </span>
                      <span className="agenda-text">
                        <strong>{b.reason || "זמן חסום"}</strong>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
