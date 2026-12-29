import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type FormEvent } from "react";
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
import { DatePicker } from "@/components/pickers";
import { emailCustomer } from "@/lib/manage.functions";
import { syncAppointmentReminder } from "@/lib/reminders.functions";
import { Field, Loading, StateCard } from "@/components/clinic";
import { BlockDialog, blockDraft, type BlockDraft } from "@/components/admin-shared";
import { ClosedDayAlerts } from "@/components/admin-closed-days";
import { AdminSummary } from "@/components/admin-summary";
import { AdminSetup } from "@/components/admin-setup";
import { AgendaAppt, CalendarGrid, WeekAgenda } from "@/components/admin-calendar";
import { Modal } from "@/components/modal";
import { Dropdown } from "@/components/dropdown";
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
  showReason,
  fmtMin,
  fmtTime,
  ilParts,
  insideWindows,
  motzashNote,
  motzashProblem,
  isClosedDate,
  normPhone,
  todayIl,
  validPhone,
  windowsFor,
  zonedToUtc,
} from "@/lib/time";

export const Route = createFileRoute("/_authenticated/admin/schedule")({
  staticData: { sitemap: false },
  component: Schedule,
});

type View = "day" | "week" | "list";
type MovePlan = { appt: AdminAppt; start: string; end: string; serviceId: string };
const smsHref = (a: { customer_phone: string }, text: string) =>
  `sms:${a.customer_phone}?&body=${encodeURIComponent(text)}`;

/** "20–26 בדצמבר 2026" for the week that starts on the given date. */
const weekRange = new Intl.DateTimeFormat("he-IL", {
  timeZone: "UTC",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const weekTitle = (from: string) =>
  weekRange.formatRange(new Date(`${from}T12:00:00Z`), new Date(`${addDays(from, 6)}T12:00:00Z`));

/** Emails the customer about a change made here; the manager is told whether it went out. */
function mailCustomer(appointmentId: string, kind: "booked" | "cancelled" | "moved") {
  const failed = () => {
    toast.error("המייל ללקוחה לא נשלח. כדאי לעדכן אותה בטלפון.");
  };
  void emailCustomer({ data: { appointmentId, kind } }).then(({ result }) => {
    if (result === "sent") toast.success("נשלח מייל ללקוחה");
    else if (result === "failed") failed();
  }, failed);
}

/** Blocked time around a chosen appointment, whichever days the diary happens to be showing. */
function useBlocksIn(start: string | null, end: string | null) {
  const q = useQuery({
    queryKey: ["admin", "blocks", start, end],
    queryFn: () => fetchBlocks(start!, end!),
    enabled: !!start && !!end && start < end,
  });
  return { data: q.data ?? [], checking: q.isLoading };
}

function Schedule() {
  const qc = useQueryClient();
  const [view, setView] = useState<View>("week");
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
  const closedReason = (d: string) =>
    hoursQ.data && isClosedDate(d, hours.closed)
      ? showReason(hours.closed.find((c) => c.date === d)?.reason ?? "שבת")
      : null;
  const dayList = appts.filter((a) => ilParts(a.start_time).date === date);
  const nextId =
    date === todayIl() ? dayList.find((a) => Date.parse(a.end_time) > Date.now())?.id : undefined;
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

  const warnings = (startIso: string, endIso: string, near: Block[]) => {
    const s = ilParts(startIso),
      e = ilParts(endIso),
      out: string[] = [];
    if (s.date !== e.date || !insideWindows(s.minutes, e.minutes, windowsOf(s.date)))
      out.push("המועד מחוץ לשעות הפעילות של הקליניקה.");
    if (
      near.some(
        (b) =>
          Date.parse(b.start_datetime) < Date.parse(endIso) &&
          Date.parse(b.end_datetime) > Date.parse(startIso),
      )
    )
      out.push("המועד נמצא בזמן חסום.");
    return out;
  };

  /** Saturday night rules: unlike the warnings above, these cannot be overridden. */
  const blocked = (startIso: string) => motzashProblem(startIso, hours.closed);

  async function applyMove(p: MovePlan, undo = false) {
    const refusal = blocked(p.start);
    if (refusal && !undo) {
      toast.error(refusal);
      setPlan(null);
      return;
    }
    setSaving(true);
    // Only a live appointment moves: the customer may have cancelled it since this screen loaded.
    const { data: changed, error } = await supabase
      .from("appointments")
      .update({ start_time: p.start, end_time: p.end, service_id: p.serviceId })
      .eq("id", p.appt.id)
      .eq("status", "confirmed")
      .select("id");
    setSaving(false);
    if (error) {
      toast.error(
        error.code === "23P01" ? "השעה תפוסה על ידי תור אחר. התור נשאר במקומו." : dbMessage(error),
      );
      setPlan(null);
      return;
    }
    if (!changed.length) {
      toast.error("התור כבר בוטל, ולכן לא הוזז.");
      void qc.invalidateQueries({ queryKey: ["admin", "appts"] });
      setPlan(null);
      setSel(null);
      return;
    }
    void syncAppointmentReminder({ data: { appointmentId: p.appt.id } }).catch(() => undefined);
    if (p.appt.customer_email && (undo || Date.parse(p.start) !== Date.parse(p.appt.start_time)))
      mailCustomer(p.appt.id, "moved");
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
  const addAt = (d: string) => setAdd({ date: d, time: "09:00" });
  const pickDay = (d: string) => {
    setDate(d);
    setView("day");
  };
  const planBlocks = useBlocksIn(plan?.start ?? null, plan?.end ?? null);
  const planWarnings = plan ? warnings(plan.start, plan.end, planBlocks.data) : [];

  return (
    <div className="admin-page">
      <div className="admin-head">
        <h1>{view === "list" ? "כל התורים" : "היומן"}</h1>
        <div className="row-actions">
          <button className="primary" onClick={() => addAt(date)}>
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
      <AdminSummary onDay={pickDay} />
      <ClosedDayAlerts />

      <div className="cal-toolbar diary-bar">
        <div className="seg" role="group" aria-label="תצוגה">
          <button aria-pressed={view === "week"} onClick={() => setView("week")}>
            שבוע
          </button>
          <button aria-pressed={view === "day"} onClick={() => setView("day")}>
            יום
          </button>
          <button aria-pressed={view === "list"} onClick={() => setView("list")}>
            רשימה
          </button>
        </div>
        {view !== "list" && (
          <div className="cal-period">
            <button
              className="icon-btn"
              aria-label={view === "week" ? "השבוע הקודם" : "היום הקודם"}
              onClick={() => shift(-1)}
            >
              <ChevronRight size={22} />
            </button>
            <h2 aria-live="polite">{view === "week" ? weekTitle(from) : fmtDay(date)}</h2>
            <button
              className="icon-btn"
              aria-label={view === "week" ? "השבוע הבא" : "היום הבא"}
              onClick={() => shift(1)}
            >
              <ChevronLeft size={22} />
            </button>
          </div>
        )}
        {view === "day" && motzashNote(date, hours.closed) && (
          <p className="admin-note">{motzashNote(date, hours.closed)}</p>
        )}
        {view !== "list" && (
          <div className="cal-tools">
            <button className="secondary" onClick={() => setDate(todayIl())}>
              היום
            </button>
            <label className="sr-only" htmlFor="jump">
              מעבר לתאריך
            </label>
            <DatePicker id="jump" className="date-jump" value={date} onChange={setDate} />
          </div>
        )}
        {view === "day" && closedReason(date) && (
          <span className="closed-badge">סגור לתורים באתר: {closedReason(date)}</span>
        )}
      </div>

      {view === "list" ? (
        <ListView services={servicesQ.data ?? []} onOpen={setSel} />
      ) : apptQ.isPending || blockQ.isPending || hoursQ.isPending ? (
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
        <div className={`sched-split ${view}`}>
          <CalendarGrid
            dates={dates}
            appts={appts}
            blocks={blocks}
            windowsOf={windowsOf}
            closedReason={closedReason}
            bounds={bounds}
            onPickDay={pickDay}
            onFree={(d, m) => setFree({ date: d, time: fmtMin(m) })}
            onAppt={setSel}
            onBlock={(b) => setBlock(blockDraft(b))}
            onDrop={dropMove}
          />
          {view === "week" && (
            <WeekAgenda
              dates={dates}
              appts={appts}
              blocks={blocks}
              closedReason={closedReason}
              onPickDay={pickDay}
              onAppt={setSel}
              onBlock={(b) => setBlock(blockDraft(b))}
              onAdd={addAt}
            />
          )}
          {view === "day" && (
            <aside className="day-side" aria-label="התורים של היום">
              <h2>{dayList.length === 1 ? "תור אחד" : `${dayList.length} תורים`}</h2>
              {dayList.length ? (
                <ul>
                  {dayList.map((a) => (
                    <AgendaAppt key={a.id} appt={a} next={a.id === nextId} onOpen={setSel} />
                  ))}
                </ul>
              ) : (
                <div className="empty-note">
                  <CalendarDays size={26} aria-hidden="true" />
                  <p>אין תורים ביום הזה.</p>
                  <button className="text-link" onClick={() => addAt(date)}>
                    הוספת תור
                  </button>
                </div>
              )}
            </aside>
          )}
        </div>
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
          blocked={blocked}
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
              <button
                className="primary"
                disabled={saving || planBlocks.checking || !!blocked(plan.start)}
                onClick={() => void applyMove(plan)}
              >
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
          {blocked(plan.start) && (
            <p role="alert" className="notice-error">
              {blocked(plan.start)}
            </p>
          )}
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
                  `שלום ${moved.appt.customer_name}, התור שלך בסברינה עבר ל${fmtDate(moved.start)} בשעה ${fmtTime(moved.start)}.`,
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
            {moved.appt.customer_email && "נשלח ללקוחה גם מייל עם המועד החדש. "}
            כדאי לעדכן את הלקוחה במועד החדש. ההודעה נפתחת מוכנה באפליקציית ההודעות של המכשיר. לקוחה
            רשומה רואה את המועד החדש ב"התורים שלי".
          </p>
        </Modal>
      )}
    </div>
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
    if (appt.customer_email) mailCustomer(appt.id, "cancelled");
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
            <Dropdown
              id="mv-s"
              value={f.serviceId}
              onChange={(v) => {
                const s = services.find((x) => x.id === v);
                setF((p) => ({
                  ...p,
                  serviceId: v,
                  duration: s ? String(s.duration_minutes) : p.duration,
                }));
              }}
              options={services.map((s) => ({ value: s.id, label: s.name }))}
            />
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
  blocked,
  onClose,
}: {
  initial: { date: string; time: string };
  services: AdminService[];
  warnings: (s: string, e: string, near: Block[]) => string[];
  blocked: (start: string) => string | null;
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
  const near = useBlocksIn(start, end);
  const warn = start && end ? warnings(start, end, near.data) : [];
  const refusal = start ? blocked(start) : null;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending || refusal) return;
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
    if (email) {
      void syncAppointmentReminder({ data: { appointmentId: made.id } }).catch(() => undefined);
      mailCustomer(made.id, "booked");
    }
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
          <button
            className="primary"
            type="submit"
            form="add-form"
            disabled={pending || near.checking || !!refusal}
          >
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
            <Dropdown
              id="ad-s"
              value={f.serviceId}
              onChange={(v) => {
                const s = services.find((x) => x.id === v);
                setF((p) => ({
                  ...p,
                  serviceId: v,
                  duration: s ? String(s.duration_minutes) : p.duration,
                }));
              }}
              options={services.map((s) => ({
                value: s.id,
                label: s.is_active ? s.name : `${s.name} (מוסתר)`,
              }))}
            />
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
          <Dropdown
            id="ls-w"
            value={opts.when}
            onChange={(v) => setOpts((o) => ({ ...o, when: v as typeof o.when }))}
            options={[
              { value: "upcoming", label: "קרובים" },
              { value: "past", label: "קודמים" },
              { value: "all", label: "הכול" },
            ]}
          />
        </div>
        <div className="field">
          <label htmlFor="ls-s">סטטוס</label>
          <Dropdown
            id="ls-s"
            value={opts.status}
            onChange={(v) => setOpts((o) => ({ ...o, status: v as typeof o.status }))}
            options={[
              { value: "confirmed", label: "מאושרים" },
              { value: "cancelled", label: "מבוטלים" },
              { value: "all", label: "הכול" },
            ]}
          />
        </div>
        <div className="field">
          <label htmlFor="ls-t">טיפול</label>
          <Dropdown
            id="ls-t"
            value={opts.serviceId || "all"}
            onChange={(v) => setOpts((o) => ({ ...o, serviceId: v === "all" ? "" : v }))}
            options={[
              { value: "all", label: "כל הטיפולים" },
              ...services.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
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
