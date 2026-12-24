import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as RPointerEvent,
} from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Phone,
  Plus,
  Ban,
  Search,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { syncAppointmentReminder } from "@/lib/reminders.functions";
import { Field, Loading, StateCard } from "@/components/clinic";
import { BlockDialog, blockDraft, type BlockDraft } from "@/components/admin-shared";
import { ClosedDayAlerts } from "@/components/admin-closed-days";
import { AdminSummary } from "@/components/admin-summary";
import { AdminSetup } from "@/components/admin-setup";
import { Modal } from "@/components/modal";
import { supabase } from "@/integrations/supabase/client";
import {
  dbMessage,
  fetchAppts,
  fetchBlocks,
  fetchHours,
  fetchServices,
  isoAt,
  minOn,
  searchAppts,
  type AdminAppt,
  type AdminService,
  type Block,
} from "@/lib/admin";
import {
  addDays,
  dayOfWeek,
  fmtDate,
  fmtDay,
  fmtDayShort,
  fmtMin,
  fmtTime,
  fmtWeekday,
  ilParts,
  insideWindows,
  isClosedDate,
  normPhone,
  todayIl,
  validPhone,
  windowsFor,
  zonedToUtc,
  type Range,
} from "@/lib/time";

export const Route = createFileRoute("/_authenticated/admin/schedule")({ component: Schedule });

const PX = 1.5; // pixels per minute
type View = "day" | "week" | "list";
type MovePlan = { appt: AdminAppt; start: string; end: string; serviceId: string };
const smsHref = (a: { customer_phone: string }, text: string) =>
  `sms:${a.customer_phone}?&body=${encodeURIComponent(text)}`;

function Schedule() {
  const qc = useQueryClient();
  const [view, setView] = useState<View>("day");
  const [date, setDate] = useState(() => todayIl());
  const [sel, setSel] = useState<AdminAppt | null>(null);
  const [free, setFree] = useState<{ date: string; time: string } | null>(null);
  const [add, setAdd] = useState<{ date: string; time: string } | null>(null);
  const [block, setBlock] = useState<BlockDraft | null>(null);
  const [plan, setPlan] = useState<MovePlan | null>(null);
  const [moved, setMoved] = useState<{ appt: AdminAppt; start: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const from = view === "week" ? addDays(date, -dayOfWeek(date)) : date;
  const dates = useMemo(
    () => Array.from({ length: view === "week" ? 7 : 1 }, (_, i) => addDays(from, i)),
    [from, view],
  );
  const fromIso = zonedToUtc(from, 0).toISOString();
  const toIso = zonedToUtc(addDays(from, dates.length), 0).toISOString();
  const apptQ = useQuery({
    queryKey: ["admin", "appts", fromIso, toIso],
    queryFn: () => fetchAppts(fromIso, toIso),
    enabled: view !== "list",
  });
  const blockQ = useQuery({
    queryKey: ["admin", "blocks", fromIso, toIso],
    queryFn: () => fetchBlocks(fromIso, toIso),
    enabled: view !== "list",
  });
  const hoursQ = useQuery({ queryKey: ["admin", "hours"], queryFn: fetchHours });
  const servicesQ = useQuery({ queryKey: ["admin", "services"], queryFn: fetchServices });

  // New and changed appointments appear without a reload.
  useEffect(() => {
    let timer = 0;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () => void qc.invalidateQueries({ queryKey: ["admin", "appts"] }),
        400,
      );
    };
    const ch = supabase
      .channel(`admin-appts-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "appointments" }, () => {
        toast.info("נקבע תור חדש");
        refresh();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "appointments" }, refresh)
      .subscribe();
    return () => {
      window.clearTimeout(timer);
      void supabase.removeChannel(ch);
    };
  }, [qc]);

  const appts = (apptQ.data ?? []).filter((a) => a.status === "confirmed");
  const blocks = blockQ.data ?? [];
  const hours = hoursQ.data ?? { hours: [], special: [], closed: [] };
  const windowsOf = (d: string) => windowsFor(d, hours.hours, hours.special, hours.closed);
  const closedReason =
    hoursQ.data && isClosedDate(date, hours.closed)
      ? (hours.closed.find((c) => c.date === date)?.reason ?? "שבת")
      : null;
  const bounds = useMemo(() => {
    let s = 8 * 60,
      e = 20 * 60;
    for (const d of dates) {
      for (const w of windowsFor(d, hours.hours, hours.special, hours.closed)) {
        s = Math.min(s, w.start);
        e = Math.max(e, w.end);
      }
      for (const a of appts) {
        const st = Date.parse(a.start_time),
          en = Date.parse(a.end_time);
        if (ilParts(st).date === d) {
          s = Math.min(s, minOn(st, d));
          e = Math.max(e, minOn(en, d));
        }
      }
    }
    return { start: Math.floor(s / 60) * 60, end: Math.ceil(e / 60) * 60 };
  }, [dates, hours, appts]);

  const warnings = (startIso: string, endIso: string, ignoreId?: string) => {
    const s = ilParts(startIso),
      e = ilParts(endIso),
      out: string[] = [];
    if (s.date !== e.date || !insideWindows(s.minutes, e.minutes, windowsOf(s.date)))
      out.push("המועד מחוץ לשעות הפעילות של הקליניקה.");
    if (
      blocks.some(
        (b) =>
          b.id !== ignoreId &&
          Date.parse(b.start_datetime) < Date.parse(endIso) &&
          Date.parse(b.end_datetime) > Date.parse(startIso),
      )
    )
      out.push("המועד נמצא בזמן חסום.");
    return out;
  };

  async function applyMove(p: MovePlan, undo = false) {
    setSaving(true);
    const { error } = await supabase
      .from("appointments")
      .update({ start_time: p.start, end_time: p.end, service_id: p.serviceId })
      .eq("id", p.appt.id);
    setSaving(false);
    if (error) {
      toast.error(
        error.code === "23P01" ? "השעה תפוסה על ידי תור אחר. התור נשאר במקומו." : dbMessage(error),
      );
      setPlan(null);
      return;
    }
    void syncAppointmentReminder({ data: { appointmentId: p.appt.id } }).catch(() => undefined);
    void qc.invalidateQueries({ queryKey: ["admin", "appts"] });
    setPlan(null);
    setSel(null);
    if (undo) {
      toast.success("ההזזה בוטלה, התור חזר למקומו");
      setMoved(null);
      return;
    }
    setMoved({ appt: p.appt, start: p.start });
    toast.success("התור הוזז", {
      duration: 10000,
      action: {
        label: "ביטול הפעולה",
        onClick: () =>
          void applyMove(
            {
              appt: p.appt,
              start: p.appt.start_time,
              end: p.appt.end_time,
              serviceId: p.appt.service_id,
            },
            true,
          ),
      },
    });
  }
  const dropMove = (a: AdminAppt, d: string, startMin: number) => {
    const start = zonedToUtc(d, startMin).toISOString();
    setPlan({
      appt: a,
      start,
      end: new Date(
        Date.parse(start) + (Date.parse(a.end_time) - Date.parse(a.start_time)),
      ).toISOString(),
      serviceId: a.service_id,
    });
  };
  const shift = (n: number) => setDate(addDays(date, n * (view === "week" ? 7 : 1)));
  const planWarnings = plan ? warnings(plan.start, plan.end) : [];

  return (
    <div className="admin-page">
      <div className="admin-head">
        <h1>
          {view === "list"
            ? "כל התורים"
            : date === todayIl() && view === "day"
              ? "היום"
              : "לוח תורים"}
        </h1>
        <div className="seg" role="group" aria-label="תצוגה">
          <button aria-pressed={view === "day"} onClick={() => setView("day")}>
            יום
          </button>
          <button
            className="desktop-only"
            aria-pressed={view === "week"}
            onClick={() => setView("week")}
          >
            שבוע
          </button>
          <button aria-pressed={view === "list"} onClick={() => setView("list")}>
            רשימה
          </button>
        </div>
        <div className="row-actions">
          <button className="primary" onClick={() => setAdd({ date, time: "09:00" })}>
            <Plus size={18} />
            הוספת תור
          </button>
          <button
            className="secondary"
            onClick={() =>
              setBlock({
                startDate: date,
                startTime: "09:00",
                endDate: date,
                endTime: "10:00",
                allDay: false,
                reason: "",
              })
            }
          >
            <Ban size={17} />
            חסימת זמן
          </button>
        </div>
      </div>
      <AdminSetup />
      <AdminSummary
        selected={view === "day" ? date : ""}
        onDay={(d) => {
          setDate(d);
          setView("day");
        }}
      />
      <ClosedDayAlerts />

      {view === "list" ? (
        <ListView services={servicesQ.data ?? []} onOpen={setSel} />
      ) : (
        <>
          <div className="date-nav">
            <button
              className="icon-btn"
              aria-label={view === "week" ? "השבוע הקודם" : "היום הקודם"}
              onClick={() => shift(-1)}
            >
              <ChevronRight size={22} />
            </button>
            <strong>
              {view === "week"
                ? `${fmtDayShort(from)} – ${fmtDayShort(addDays(from, 6))}`
                : fmtDay(date)}
            </strong>
            <button
              className="icon-btn"
              aria-label={view === "week" ? "השבוע הבא" : "היום הבא"}
              onClick={() => shift(1)}
            >
              <ChevronLeft size={22} />
            </button>
            <button className="text-link" onClick={() => setDate(todayIl())}>
              היום
            </button>
            <label className="sr-only" htmlFor="jump">
              מעבר לתאריך
            </label>
            <input
              id="jump"
              className="field-input date-jump"
              type="date"
              value={date}
              onChange={(e) => {
                if (e.target.value) setDate(e.target.value);
              }}
            />
            {view === "day" && closedReason && (
              <span className="closed-badge">סגור לתורים באתר: {closedReason}</span>
            )}
          </div>
          {apptQ.isPending || blockQ.isPending || hoursQ.isPending ? (
            <div className="skeleton-list" aria-busy="true" aria-label="טוען">
              <span className="skeleton-row sk-timeline" />
            </div>
          ) : apptQ.isError || blockQ.isError || hoursQ.isError ? (
            <StateCard
              icon={<WifiOff size={26} />}
              title="לא הצלחנו לטעון את הלוח"
              action={
                <button
                  className="primary"
                  onClick={() => {
                    void apptQ.refetch();
                    void blockQ.refetch();
                    void hoursQ.refetch();
                  }}
                >
                  לנסות שוב
                </button>
              }
            >
              בדקי את החיבור לאינטרנט.
            </StateCard>
          ) : (
            <div className="sched-split">
              <div className={`timeline ${view}`}>
                <div
                  className="gutter"
                  style={{ height: (bounds.end - bounds.start) * PX }}
                  aria-hidden="true"
                >
                  {Array.from({ length: (bounds.end - bounds.start) / 60 + 1 }, (_, i) => (
                    <span key={i} style={{ top: i * 60 * PX }}>
                      {fmtMin(bounds.start + i * 60)}
                    </span>
                  ))}
                </div>
                {dates.map((d) => (
                  <div key={d} className="day-wrap">
                    {view === "week" && (
                      <button
                        className={`day-title ${d === todayIl() ? "today" : ""}`}
                        onClick={() => {
                          setDate(d);
                          setView("day");
                        }}
                      >
                        {fmtWeekday(d)} {fmtDayShort(d)}
                      </button>
                    )}
                    <DayColumn
                      date={d}
                      start={bounds.start}
                      end={bounds.end}
                      appts={appts}
                      blocks={blocks}
                      windows={windowsOf(d)}
                      onFree={(m) => setFree({ date: d, time: fmtMin(m) })}
                      onAppt={setSel}
                      onBlock={(b) => setBlock(blockDraft(b))}
                      onDrop={(a, m) => dropMove(a, d, m)}
                    />
                  </div>
                ))}
              </div>
              {view === "day" && (
                <aside className="day-side" aria-label="התורים של היום">
                  <h2>{appts.filter((a) => ilParts(a.start_time).date === date).length} תורים</h2>
                  {(() => {
                    const list = appts.filter((a) => ilParts(a.start_time).date === date);
                    const nextId = list.find((a) => Date.parse(a.end_time) > Date.now())?.id;
                    return list.length ? (
                      <ul className="appt-list">
                        {list.map((a) => (
                          <li
                            key={a.id}
                            className={`appt-row ${a.id === nextId && date === todayIl() ? "next" : ""}`}
                          >
                            <button className="row-main" onClick={() => setSel(a)}>
                              <strong>
                                <bdi>{fmtTime(a.start_time)}</bdi> · {a.customer_name}
                              </strong>
                              <span>{a.services?.name}</span>
                            </button>
                            <a
                              className="icon-btn"
                              href={`tel:${a.customer_phone}`}
                              aria-label={`חיוג אל ${a.customer_name}`}
                            >
                              <Phone size={19} />
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="empty-note">
                        <CalendarDays size={26} aria-hidden="true" />
                        <p>אין תורים ביום הזה.</p>
                        <button
                          className="text-link"
                          onClick={() => setAdd({ date, time: "09:00" })}
                        >
                          הוספת תור
                        </button>
                      </div>
                    );
                  })()}
                </aside>
              )}
            </div>
          )}
        </>
      )}

      {free && (
        <Modal
          open
          onOpenChange={(o) => {
            if (!o) setFree(null);
          }}
          title="חלון פנוי"
          description={fmtDay(free.date)}
          footer={
            <div className="modal-actions">
              <button
                className="primary"
                onClick={() => {
                  setAdd(free);
                  setFree(null);
                }}
              >
                <Plus size={18} />
                הוספת תור
              </button>
              <button
                className="secondary"
                onClick={() => {
                  setBlock({
                    startDate: free.date,
                    startTime: free.time,
                    endDate: free.date,
                    endTime: fmtMin(
                      Math.min(
                        1439,
                        Number(free.time.slice(0, 2)) * 60 + Number(free.time.slice(3)) + 60,
                      ),
                    ),
                    allDay: false,
                    reason: "",
                  });
                  setFree(null);
                }}
              >
                <Ban size={17} />
                חסימת זמן
              </button>
            </div>
          }
        >
          <Field
            id="free-time"
            label="שעת התחלה"
            type="time"
            step={900}
            value={free.time}
            onChange={(v) => setFree({ ...free, time: v })}
          />
        </Modal>
      )}
      {add && (
        <AddDialog
          initial={add}
          services={servicesQ.data ?? []}
          warnings={warnings}
          onClose={() => setAdd(null)}
        />
      )}
      {block && <BlockDialog initial={block} onClose={() => setBlock(null)} />}
      {sel && !plan && (
        <ApptDialog
          appt={sel}
          services={servicesQ.data ?? []}
          onClose={() => setSel(null)}
          onPlan={setPlan}
        />
      )}
      {plan && (
        <Modal
          open
          onOpenChange={(o) => {
            if (!o) setPlan(null);
          }}
          title="להזיז את התור?"
          description={`${plan.appt.customer_name} · ${plan.appt.services?.name ?? ""}`}
          footer={
            <div className="modal-actions">
              <button className="primary" disabled={saving} onClick={() => void applyMove(plan)}>
                {saving ? "שומרת…" : planWarnings.length ? "להזיז בכל זאת" : "אישור ההזזה"}
              </button>
              <button className="secondary" onClick={() => setPlan(null)}>
                ביטול
              </button>
            </div>
          }
        >
          <dl className="from-to">
            <div>
              <dt>מ־</dt>
              <dd>
                {fmtDate(plan.appt.start_time)},{" "}
                <bdi>
                  {fmtTime(plan.appt.start_time)}–{fmtTime(plan.appt.end_time)}
                </bdi>
              </dd>
            </div>
            <div>
              <dt>אל</dt>
              <dd>
                <strong>
                  {fmtDate(plan.start)},{" "}
                  <bdi>
                    {fmtTime(plan.start)}–{fmtTime(plan.end)}
                  </bdi>
                </strong>
              </dd>
            </div>
          </dl>
          {planWarnings.map((w) => (
            <p key={w} role="alert" className="notice-warn">
              {w}
            </p>
          ))}
        </Modal>
      )}
      {moved && (
        <Modal
          open
          onOpenChange={(o) => {
            if (!o) setMoved(null);
          }}
          title="התור הוזז"
          description={`${moved.appt.customer_name}: ${fmtDate(moved.start)} בשעה ${fmtTime(moved.start)}`}
          footer={
            <div className="modal-actions">
              <a
                className="primary"
                href={smsHref(
                  moved.appt,
                  `שלום ${moved.appt.customer_name}, התור שלך בסברינה עבר ליום ${fmtDate(moved.start)} בשעה ${fmtTime(moved.start)}.`,
                )}
              >
                <MessageSquare size={18} />
                הודעה ללקוחה
              </a>
              <a className="secondary" href={`tel:${moved.appt.customer_phone}`}>
                <Phone size={18} />
                חיוג
              </a>
              <button className="text-link" onClick={() => setMoved(null)}>
                סגירה
              </button>
            </div>
          }
        >
          <p>
            כדאי לעדכן את הלקוחה במועד החדש. ההודעה נפתחת מוכנה באפליקציית ההודעות של המכשיר. לקוחה
            רשומה רואה את המועד החדש ב"התורים שלי".
          </p>
        </Modal>
      )}
    </div>
  );
}

function DayColumn({
  date,
  start,
  end,
  appts,
  blocks,
  windows,
  onFree,
  onAppt,
  onBlock,
  onDrop,
}: {
  date: string;
  start: number;
  end: number;
  appts: AdminAppt[];
  blocks: Block[];
  windows: Range[];
  onFree: (m: number) => void;
  onAppt: (a: AdminAppt) => void;
  onBlock: (b: Block) => void;
  onDrop: (a: AdminAppt, m: number) => void;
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
    top: (Math.max(s, start) - start) * PX,
    height: Math.max(18, (Math.min(e, end) - Math.max(s, start)) * PX),
  });
  return (
    <div className="day-col" style={{ height: (end - start) * PX }}>
      {Array.from({ length: (end - start) / 60 }, (_, i) => (
        <span key={i} className="hour-line" style={{ top: i * 60 * PX }} />
      ))}
      {closed.map((c) => (
        <div key={c.start} className="closed" style={box(c.start, c.end)} />
      ))}
      {gaps.map((g) => (
        <button
          key={g.start}
          className="free"
          style={box(g.start, g.end)}
          onClick={() => onFree(g.start)}
          aria-label={`${fmtDay(date)}, פנוי מ-${fmtMin(g.start)} עד ${fmtMin(g.end)}. הוספת תור או חסימה`}
        >
          <span>
            פנוי{" "}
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
          <span>חסום{x.reason ? ` · ${x.reason}` : ""}</span>
        </button>
      ))}
      {A.map(({ x, s, e }) => (
        <ApptCard
          key={x.id}
          appt={x}
          style={box(s, e)}
          startMin={s}
          onOpen={() => onAppt(x)}
          onDrop={(m) => onDrop(x, m)}
        />
      ))}
    </div>
  );
}

/** Drag with the mouse, or long-press then drag on touch, in 15-minute steps. */
function ApptCard({
  appt,
  style,
  startMin,
  onOpen,
  onDrop,
}: {
  appt: AdminAppt;
  style: { top: number; height: number };
  startMin: number;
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
    const d = e.clientY - st.y;
    if (!st.active) {
      if (Math.abs(d) > 8) {
        window.clearTimeout(st.timer);
        drag.current = null;
      }
      return;
    }
    if (Math.abs(d) > 5) st.moved = true;
    if (st.moved) setDy(Math.round(d / PX / 15) * 15);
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
  return (
    <button
      ref={ref}
      className={`appt ${held || dy ? "dragging" : ""}`}
      style={{ ...style, transform: dy ? `translateY(${dy * PX}px)` : undefined }}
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
      <strong>
        <bdi>{dy ? fmtMin(Math.max(0, startMin + dy)) : fmtTime(appt.start_time)}</bdi>{" "}
        {appt.customer_name}
      </strong>
      <span>{appt.services?.name}</span>
    </button>
  );
}

function ApptDialog({
  appt,
  services,
  onClose,
  onPlan,
}: {
  appt: AdminAppt;
  services: AdminService[];
  onClose: () => void;
  onPlan: (p: MovePlan) => void;
}) {
  const qc = useQueryClient();
  const s0 = ilParts(appt.start_time);
  const [mode, setMode] = useState<"view" | "move" | "cancel">("view");
  const [f, setF] = useState({
    date: s0.date,
    time: fmtMin(s0.minutes),
    serviceId: appt.service_id,
    duration: String(Math.round((Date.parse(appt.end_time) - Date.parse(appt.start_time)) / 60000)),
  });
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const active = appt.status === "confirmed";
  async function cancel() {
    if (pending) return;
    setPending(true);
    const { error: err } = await supabase
      .from("appointments")
      .update({ status: "cancelled" })
      .eq("id", appt.id);
    setPending(false);
    if (err) {
      toast.error(dbMessage(err));
      return;
    }
    void syncAppointmentReminder({ data: { appointmentId: appt.id } }).catch(() => undefined);
    toast.success("התור בוטל");
    void qc.invalidateQueries({ queryKey: ["admin"] });
    onClose();
  }
  function next(e: FormEvent) {
    e.preventDefault();
    const dur = Number(f.duration);
    if (!f.date || !f.time || !Number.isInteger(dur) || dur < 5 || dur > 600) {
      setError("בחרי תאריך, שעה ומשך בדקות (5 עד 600)");
      return;
    }
    const start = isoAt(f.date, f.time);
    onPlan({
      appt,
      start,
      end: new Date(Date.parse(start) + dur * 60000).toISOString(),
      serviceId: f.serviceId,
    });
  }
  const footer =
    mode === "move" ? (
      <div className="modal-actions">
        <button className="primary" type="submit" form="move-form">
          המשך
        </button>
        <button className="secondary" onClick={() => setMode("view")}>
          חזרה
        </button>
      </div>
    ) : mode === "cancel" ? (
      <div className="modal-actions">
        <button className="primary danger-bg" disabled={pending} onClick={() => void cancel()}>
          {pending ? "מבטלת…" : "כן, לבטל את התור"}
        </button>
        <button className="secondary" onClick={() => setMode("view")}>
          להשאיר
        </button>
      </div>
    ) : (
      <div className="modal-actions">
        <a className="primary" href={`tel:${appt.customer_phone}`}>
          <Phone size={18} />
          חיוג
        </a>
        <a className="secondary" href={smsHref(appt, `שלום ${appt.customer_name}, `)}>
          <MessageSquare size={18} />
          הודעה
        </a>
        {active && (
          <>
            <button className="secondary" onClick={() => setMode("move")}>
              הזזת תור
            </button>
            <button className="text-link danger" onClick={() => setMode("cancel")}>
              ביטול התור
            </button>
          </>
        )}
      </div>
    );
  return (
    <Modal
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={mode === "cancel" ? "לבטל את התור?" : appt.customer_name}
      description={`${appt.services?.name ?? "טיפול"} · ${fmtDate(appt.start_time)}, ${fmtTime(appt.start_time)}–${fmtTime(appt.end_time)}`}
      footer={footer}
    >
      {mode === "view" && (
        <dl className="confirm-details">
          <div>
            <dt>טלפון</dt>
            <dd>
              <bdi>{appt.customer_phone}</bdi>
            </dd>
          </div>
          <div>
            <dt>סטטוס</dt>
            <dd>{active ? "מאושר" : "בוטל"}</dd>
          </div>
          <div>
            <dt>לקוחה רשומה</dt>
            <dd>{appt.user_id ? "כן" : "לא"}</dd>
          </div>
          {appt.customer_notes && (
            <div>
              <dt>הערות</dt>
              <dd className="pre">{appt.customer_notes}</dd>
            </div>
          )}
        </dl>
      )}
      {mode === "cancel" && (
        <p>
          השעה תתפנה לקביעת תורים. הלקוחה אינה מקבלת הודעה אוטומטית, ותזכורת המייל של התור מתבטלת.
        </p>
      )}
      {mode === "move" && (
        <form id="move-form" onSubmit={next} noValidate>
          <div className="grid-2">
            <Field
              id="mv-d"
              label="תאריך"
              type="date"
              value={f.date}
              onChange={(v) => setF((p) => ({ ...p, date: v }))}
              required
            />
            <Field
              id="mv-t"
              label="שעה"
              type="time"
              step={900}
              value={f.time}
              onChange={(v) => setF((p) => ({ ...p, time: v }))}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="mv-s">טיפול</label>
            <select
              id="mv-s"
              className="field-input"
              value={f.serviceId}
              onChange={(e) => {
                const s = services.find((x) => x.id === e.target.value);
                setF((p) => ({
                  ...p,
                  serviceId: e.target.value,
                  duration: s ? String(s.duration_minutes) : p.duration,
                }));
              }}
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <Field
            id="mv-m"
            label="משך בדקות"
            type="number"
            inputMode="numeric"
            min={5}
            step={5}
            value={f.duration}
            onChange={(v) => setF((p) => ({ ...p, duration: v }))}
            error={error}
            required
          />
        </form>
      )}
    </Modal>
  );
}

function AddDialog({
  initial,
  services,
  warnings,
  onClose,
}: {
  initial: { date: string; time: string };
  services: AdminService[];
  warnings: (s: string, e: string) => string[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const first = services.find((s) => s.is_active) ?? services[0];
  const [f, setF] = useState({
    ...initial,
    serviceId: first?.id ?? "",
    duration: String(first?.duration_minutes ?? 30),
    name: "",
    phone: "",
    email: "",
    notes: "",
  });
  const [errors, setErrors] = useState<{
    name?: string;
    phone?: string;
    email?: string;
    form?: string;
  }>({});
  const [pending, setPending] = useState(false);
  const dur = Number(f.duration);
  const start = f.date && f.time ? isoAt(f.date, f.time) : null;
  const end = start && dur > 0 ? new Date(Date.parse(start) + dur * 60000).toISOString() : null;
  const warn = start && end ? warnings(start, end) : [];
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const next: typeof errors = {};
    if (f.name.trim().length < 2) next.name = "כתבי את שם הלקוחה";
    const email = f.email.trim().toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      next.email = "כתבי כתובת אימייל תקינה, או השאירי ריק";
    if (!validPhone(f.phone)) next.phone = "כתבי מספר טלפון ישראלי תקין";
    if (!f.serviceId || !start || !end || !Number.isInteger(dur) || dur < 5)
      next.form = "בחרי טיפול, תאריך, שעה ומשך";
    setErrors(next);
    if (Object.keys(next).length || !start || !end) return;
    setPending(true);
    const { data: made, error } = await supabase
      .from("appointments")
      .insert({
        service_id: f.serviceId,
        customer_name: f.name.trim(),
        customer_phone: normPhone(f.phone),
        customer_notes: f.notes.trim() || null,
        customer_email: email || null,
        start_time: start,
        end_time: end,
      })
      .select("id")
      .single();
    setPending(false);
    if (error) {
      setErrors({ form: dbMessage(error) });
      return;
    }
    if (email)
      void syncAppointmentReminder({ data: { appointmentId: made.id } }).catch(() => undefined);
    toast.success("התור נשמר");
    void qc.invalidateQueries({ queryKey: ["admin", "appts"] });
    onClose();
  }
  return (
    <Modal
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title="הוספת תור"
      description="לתור שנקבע בטלפון או בקליניקה."
      footer={
        <div className="modal-actions">
          <button className="primary" type="submit" form="add-form" disabled={pending}>
            {pending ? "שומרת…" : warn.length ? "שמירה בכל זאת" : "שמירת התור"}
          </button>
          <button className="secondary" onClick={onClose}>
            ביטול
          </button>
        </div>
      }
    >
      {!services.length ? (
        <p>צריך להוסיף טיפול אחד לפחות במסך הטיפולים.</p>
      ) : (
        <form id="add-form" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="ad-s">טיפול</label>
            <select
              id="ad-s"
              className="field-input"
              value={f.serviceId}
              onChange={(e) => {
                const s = services.find((x) => x.id === e.target.value);
                setF((p) => ({
                  ...p,
                  serviceId: e.target.value,
                  duration: s ? String(s.duration_minutes) : p.duration,
                }));
              }}
            >
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                  {s.is_active ? "" : " (מוסתר)"}
                </option>
              ))}
            </select>
          </div>
          <div className="grid-2">
            <Field
              id="ad-d"
              label="תאריך"
              type="date"
              value={f.date}
              onChange={(v) => setF((p) => ({ ...p, date: v }))}
              required
            />
            <Field
              id="ad-t"
              label="שעה"
              type="time"
              step={900}
              value={f.time}
              onChange={(v) => setF((p) => ({ ...p, time: v }))}
              required
            />
          </div>
          <Field
            id="ad-m"
            label="משך בדקות"
            type="number"
            inputMode="numeric"
            min={5}
            step={5}
            value={f.duration}
            onChange={(v) => setF((p) => ({ ...p, duration: v }))}
            required
          />
          <Field
            id="ad-n"
            label="שם הלקוחה"
            value={f.name}
            onChange={(v) => setF((p) => ({ ...p, name: v }))}
            error={errors.name}
            required
            maxLength={100}
          />
          <Field
            id="ad-p"
            label="טלפון"
            type="tel"
            inputMode="tel"
            dir="ltr"
            value={f.phone}
            onChange={(v) => setF((p) => ({ ...p, phone: v }))}
            error={errors.phone}
            required
            maxLength={20}
          />
          <Field
            id="ad-e"
            label="אימייל (לא חובה)"
            type="email"
            inputMode="email"
            dir="ltr"
            value={f.email}
            onChange={(v) => setF((p) => ({ ...p, email: v }))}
            error={errors.email}
            maxLength={254}
            hint="לתזכורת במייל 24 שעות לפני התור"
          />
          <Field
            id="ad-o"
            label="הערות"
            textarea
            value={f.notes}
            onChange={(v) => setF((p) => ({ ...p, notes: v }))}
            maxLength={1000}
          />
          {warn.map((w) => (
            <p key={w} role="alert" className="notice-warn">
              {w}
            </p>
          ))}
          {errors.form && (
            <p role="alert" className="notice-error">
              {errors.form}
            </p>
          )}
        </form>
      )}
    </Modal>
  );
}

function ListView({
  services,
  onOpen,
}: {
  services: AdminService[];
  onOpen: (a: AdminAppt) => void;
}) {
  const [input, setInput] = useState("");
  const [opts, setOpts] = useState<{
    q: string;
    when: "upcoming" | "past" | "all";
    status: "confirmed" | "cancelled" | "all";
    serviceId: string;
  }>({ q: "", when: "upcoming", status: "confirmed", serviceId: "" });
  useEffect(() => {
    const t = window.setTimeout(() => setOpts((o) => ({ ...o, q: input })), 350);
    return () => window.clearTimeout(t);
  }, [input]);
  const q = useQuery({
    queryKey: ["admin", "appts", "list", opts],
    queryFn: () => searchAppts(opts),
  });
  return (
    <div>
      <div className="filters">
        <Field id="ls-q" label="חיפוש לפי שם או טלפון" value={input} onChange={setInput} />
        <div className="field">
          <label htmlFor="ls-w">מועד</label>
          <select
            id="ls-w"
            className="field-input"
            value={opts.when}
            onChange={(e) => setOpts((o) => ({ ...o, when: e.target.value as typeof o.when }))}
          >
            <option value="upcoming">קרובים</option>
            <option value="past">קודמים</option>
            <option value="all">הכול</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="ls-s">סטטוס</label>
          <select
            id="ls-s"
            className="field-input"
            value={opts.status}
            onChange={(e) => setOpts((o) => ({ ...o, status: e.target.value as typeof o.status }))}
          >
            <option value="confirmed">מאושרים</option>
            <option value="cancelled">מבוטלים</option>
            <option value="all">הכול</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="ls-t">טיפול</label>
          <select
            id="ls-t"
            className="field-input"
            value={opts.serviceId}
            onChange={(e) => setOpts((o) => ({ ...o, serviceId: e.target.value }))}
          >
            <option value="">כל הטיפולים</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {q.isPending ? (
        <Loading rows={5} />
      ) : q.isError ? (
        <StateCard
          icon={<WifiOff size={26} />}
          title="לא הצלחנו לטעון את התורים"
          action={
            <button className="primary" onClick={() => void q.refetch()}>
              לנסות שוב
            </button>
          }
        />
      ) : !q.data.length ? (
        <StateCard icon={<Search size={26} />} title="לא נמצאו תורים">
          נסי לשנות את החיפוש או את הסינון.
        </StateCard>
      ) : (
        <ul className="appt-list">
          {q.data.map((a) => (
            <li key={a.id} className="appt-row">
              <button className="row-main" onClick={() => onOpen(a)}>
                <strong>
                  {a.customer_name} · <bdi>{a.customer_phone}</bdi>
                </strong>
                <span>
                  {a.services?.name} · {fmtDate(a.start_time)}, <bdi>{fmtTime(a.start_time)}</bdi>
                  {a.status === "cancelled" ? " · בוטל" : ""}
                </span>
              </button>
              <a
                className="icon-btn"
                href={`tel:${a.customer_phone}`}
                aria-label={`חיוג אל ${a.customer_name}`}
              >
                <Phone size={19} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
