import { WinkFace } from "@/components/bot-face";
import { BOOKED_EVENT } from "@/lib/bot";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type FormEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  Zap,
} from "lucide-react";
import { he } from "date-fns/locale";
import { motion, useReducedMotion } from "motion/react";
import {
  Field,
  Loading,
  RouteError,
  RouteNotFound,
  StateCard,
  TreatmentModal,
  cactus,
  marble,
} from "@/components/clinic";
import { LaserAreas } from "@/components/laser-areas";
import { SplashLogo } from "@/components/splash";
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Turnstile } from "@/components/turnstile";
import { useClinic } from "@/hooks/use-clinic";
import { bookAppointment, getBookingConfig } from "@/lib/booking.functions";
import { isLaser, laserInstructions, pageHead } from "@/lib/clinic-config";
import { areasQuery, hoursQuery, servicesQuery } from "@/lib/queries";
import { areasMinutes, defaultAreas } from "@/lib/laser";
import { manageUrl } from "@/lib/manage-url";
import {
  addDays,
  dayGreeting,
  downloadIcs,
  googleCalendarUrl,
  fmtDate,
  fmtDay,
  fmtDayShort,
  fmtPrice,
  fmtTime,
  fmtWeekday,
  groupOf,
  normPhone,
  slotsFor,
  todayIl,
  validPhone,
  windowsFor,
  type Busy,
  type Slot,
  fromLocal,
  toLocal,
} from "@/lib/time";
import type { Service } from "@/lib/clinic.functions";
import { wazeLink } from "@/lib/waze";
import { WazeIcon } from "@/components/waze-icon";

export const Route = createFileRoute("/booking")({
  staticData: { sitemap: true },
  validateSearch: (
    s: Record<string, unknown>,
  ): { service?: string; step?: 2 | 3; t?: string; a?: string; at?: string } => ({
    ...(typeof s["service"] === "string" ? { service: s["service"] } : {}),
    ...(Number(s["step"]) === 2 || Number(s["step"]) === 3
      ? { step: Number(s["step"]) as 2 | 3 }
      : {}),
    ...(typeof s["t"] === "string" ? { t: s["t"] } : {}),
    ...(typeof s["a"] === "string" ? { a: s["a"] } : {}),
    // A time to mark on arrival (an instant, or "next" for the nearest one), sent by the site assistant.
    ...(typeof s["at"] === "string" ? { at: s["at"] } : {}),
  }),
  head: () =>
    pageHead("קביעת תור | סברינה", "בחרי טיפול, יום ושעה וקבעי תור בקליניקת סברינה בפחות מדקה."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(servicesQuery),
      context.queryClient.ensureQueryData(hoursQuery),
    ]);
  },
  component: Booking,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

type Done = {
  id: string;
  name: string;
  start: string;
  end: string;
  price: number;
  manageKey: string;
  emailed: boolean;
};
const stepNames = ["טיפול", "תאריך ושעה", "פרטים"];
/** The month view's day, with "היום" under today's number. */
function MonthDay({ children, ...props }: ComponentProps<typeof CalendarDayButton>) {
  return (
    <CalendarDayButton {...props}>
      {children}
      {props.modifiers["today"] && <span className="today-word">היום</span>}
    </CalendarDayButton>
  );
}
/** The three treatments shown large at the top, in this order. */
function splitFeatured(services: Service[]) {
  const featured = [
    services.find((s) => s.name.includes("שעו") && s.name.includes("פנים")) ??
      services.find((s) => s.name.includes("שעו")),
    services.find((s) => isLaser(s.name)),
    services.find((s) => s.name.includes("גבות")),
  ].filter((s): s is Service => !!s);
  return { featured, others: services.filter((s) => !featured.includes(s)) };
}
const toBusy = (rows: { slot_start: string; slot_end: string }[]): Busy[] =>
  rows.map((b) => ({ start: Date.parse(b.slot_start), end: Date.parse(b.slot_end) }));

function Booking() {
  const reducedMotion = useReducedMotion();
  const { data: all } = useSuspenseQuery(servicesQuery);
  const { data: hrs } = useSuspenseQuery(hoursQuery);
  const services = all.filter((s) => s.is_active);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const { user, ready } = useAuth();
  const clinicConfig = useClinic();
  const book = useServerFn(bookAppointment);
  const loadConfig = useServerFn(getBookingConfig);
  const configQ = useQuery({
    queryKey: ["booking-config"],
    queryFn: () => loadConfig(),
    staleTime: 10 * 60_000,
  });
  const siteKey = configQ.data?.turnstileSiteKey ?? null;
  const [token, setToken] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [date, setDate] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  // The part of the day whose hours are shown; null follows the chosen hour, else the first free one.
  const [part, setPart] = useState<string | null>(null);
  // Treatment and step live in the address, so the phone back button goes one step back and keeps the choices.
  const router = useRouter();
  const serviceId = services.find((s) => s.id === search.service)?.id ?? null;
  const step: 1 | 2 | 3 = !serviceId
    ? 1
    : search.step === 3 && slot
      ? 3
      : search.step || search.service
        ? 2
        : 1;
  const entry = useRef(router.history.location.state.__TSR_index);
  const goStep = (next: 2 | 3, replace = false) =>
    void navigate({ to: ".", search: (p) => ({ ...p, step: next }), replace, resetScroll: false });
  const goBack = () => {
    if (router.history.location.state.__TSR_index > entry.current) router.history.back();
    else
      void navigate({
        to: ".",
        search: () => (step === 3 && serviceId ? { service: serviceId, step: 2 as const } : {}),
        replace: true,
        resetScroll: false,
      });
  };
  const [showCal, setShowCal] = useState(false);
  // Which week of the day picker is shown; null follows the chosen day.
  const [page, setPage] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", notes: "" });
  const [errors, setErrors] = useState<{
    name?: string;
    phone?: string;
    email?: string;
    form?: string;
  }>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), [step]);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const firstStep = useRef(step);
  const moved = useRef(false);
  if (step !== firstStep.current) moved.current = true;
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    heading.current?.focus();
    window.scrollTo({ top: 0 });
  }, [step, done]);

  const lastT = useRef(search.t);
  if (search.t) lastT.current = search.t;
  const service = services.find((s) => s.id === serviceId) ?? null;
  // Laser areas: the manager's list with a time for each, or the known list until there is one.
  const [areas, setAreas] = useState<string[]>([]);
  const areasQ = useQuery(areasQuery);
  const areasOf = (id: string) => {
    if (!areasQ.data) return null;
    const own = areasQ.data.areas.filter((a) => a.service_id === id);
    return own.length ? own : defaultAreas(id);
  };
  const laser = !!service && isLaser(service.name);
  const chosenAreas = laser
    ? (areasOf(service.id) ?? []).filter((a) => areas.includes(a.name))
    : [];
  const duration = areasMinutes(service?.duration_minutes ?? 0, chosenAreas);
  const today = now ? todayIl(now) : null;

  const busyQ = useQuery({
    queryKey: ["busy", today],
    enabled: !!today && step >= 2,
    staleTime: 20_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_busy_range", {
        from_date: today!,
        to_date: addDays(today!, 61),
      });
      if (error) throw error;
      return toBusy(data);
    },
  });
  const dayQ = useQuery({
    queryKey: ["busy-day", date],
    enabled: !!date && step >= 2,
    staleTime: 5_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_busy_slots", { target_date: date! });
      if (error) throw error;
      return toBusy(data);
    },
  });
  const profileQ = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name,phone")
        .eq("id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    const p = profileQ.data;
    if (p) setForm((f) => ({ ...f, name: f.name || p.display_name, phone: f.phone || p.phone }));
  }, [profileQ.data]);
  useEffect(() => {
    const mail = user?.email;
    if (mail) setForm((f) => ({ ...f, email: f.email || mail }));
  }, [user?.email]);

  const days = useMemo(() => {
    if (!today || !now || !busyQ.data || !duration) return [];
    return Array.from({ length: 61 }, (_, i) => {
      const d = addDays(today, i);
      return {
        date: d,
        slots: slotsFor(
          d,
          duration,
          windowsFor(d, hrs.hours, hrs.special, hrs.closed),
          busyQ.data,
          now,
        ),
      };
    });
  }, [today, now, busyQ.data, duration, hrs]);
  const open = useMemo(
    () => new Set(days.filter((d) => d.slots.length).map((d) => d.date)),
    [days],
  );
  const daySlots = useMemo(
    () =>
      date && now && duration
        ? slotsFor(
            date,
            duration,
            windowsFor(date, hrs.hours, hrs.special, hrs.closed),
            dayQ.data ?? busyQ.data ?? [],
            now,
          )
        : [],
    [date, now, duration, hrs, dayQ.data, busyQ.data],
  );
  const nearest = days.find((d) => d.slots.length);
  // The chosen hour can be taken while she is still typing: say so and go back to the hours.
  useEffect(() => {
    if (pending || done) return;
    if (!slot || !date || !dayQ.data || daySlots.some((s) => s.iso === slot.iso)) return;
    const from = Date.parse(slot.iso);
    if (dayQ.data.some((b) => b.start < from + duration * 60000 && b.end > from))
      setNotice("השעה נתפסה הרגע. בחרי שעה אחרת");
    setSlot(null);
    if (search.step === 3) goStep(2, true);
  }, [daySlots, dayQ.data, slot, date, pending, done]);

  const pickService = (id: string, replace = false) => {
    if (id !== serviceId) {
      setSlot(null);
    }
    setNotice(null);
    const chosen = services.find((s) => s.id === id);
    // Laser first asks which areas; the treatment is chosen once they are confirmed.
    if (chosen && isLaser(chosen.name)) {
      void navigate({
        to: ".",
        search: (p) => {
          const { t: _t, ...rest } = p;
          return { ...rest, a: id };
        },
        replace,
        resetScroll: false,
      });
      return;
    }
    void navigate({
      to: ".",
      search: () => ({ service: id, step: 2 as const }),
      replace,
      resetScroll: false,
    });
  };
  const openAreas = () =>
    serviceId &&
    void navigate({ to: ".", search: (p) => ({ ...p, a: serviceId }), resetScroll: false });
  const closeAreas = () => {
    // Without any area a laser appointment cannot go on: back to the treatments.
    if (laser && !chosenAreas.length) void navigate({ to: ".", search: {}, replace: true });
    else if (router.history.location.state.__TSR_index > entry.current) router.history.back();
    else
      void navigate({
        to: ".",
        search: (p) => {
          const { a: _a, ...rest } = p;
          return rest;
        },
        replace: true,
        resetScroll: false,
      });
  };
  const confirmAreas = () => {
    const id = search.a;
    if (!id) return;
    if (id === serviceId) closeAreas();
    else
      void navigate({
        to: ".",
        search: (p) => ({ service: id, step: 2 as const, ...(p.at ? { at: p.at } : {}) }),
        replace: true,
        resetScroll: false,
      });
  };
  // A link or a reload straight into a laser booking first passes the window: sign in, then areas.
  const needsWindow =
    ready && laser && step > 1 && !done && !search.a && (!user || !chosenAreas.length);
  useEffect(() => {
    if (needsWindow && serviceId && areasQ.data)
      void navigate({
        to: ".",
        search: (p) => ({ a: serviceId, ...(p.at ? { at: p.at } : {}) }),
        replace: true,
        resetScroll: false,
      });
  }, [needsWindow, serviceId, areasQ.data, navigate]);
  // Going back from the confirmation must not reopen the form of an appointment that is already saved.
  useEffect(() => {
    if (!done || search.step === 3) return;
    if (search.at)
      setDone(null); // another appointment, asked from the assistant
    else void navigate({ to: "/", replace: true });
  }, [done, search.step, search.at, navigate]);
  // Arriving with a time: mark it, or the nearest one if it has just been taken. Nothing is booked.
  const ready2 = step === 2 && !search.a && days.length > 0 && (!laser || chosenAreas.length > 0);
  useEffect(() => {
    const at = search.at;
    if (!at || !ready2) return;
    const wanted = days.find((d) => d.slots.some((s) => s.iso === at));
    const day = wanted ?? days.find((d) => d.slots.length);
    setDate(day?.date ?? null);
    setPage(null);
    setPart(null);
    setSlot(wanted?.slots.find((s) => s.iso === at) ?? day?.slots[0] ?? null);
    setNotice(!wanted && at !== "next" ? "השעה שהוצעה כבר נתפסה. סימנתי את הקרובה הבאה" : null);
    void navigate({
      to: ".",
      search: (p) => {
        const { at: _at, ...rest } = p;
        return rest;
      },
      replace: true,
      resetScroll: false,
    });
  }, [search.at, ready2, days, navigate]);
  const pickDate = (d: string) => {
    setDate(d);
    setPage(null);
    setPart(null);
    setSlot(null);
    setNotice(null);
  };
  const closeModal = () =>
    void navigate({
      to: ".",
      search: (p) => {
        const { t: _t, ...rest } = p;
        return rest;
      },
      replace: true,
      resetScroll: false,
    });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending || !service || !slot) return;
    const next: typeof errors = {};
    if (form.name.trim().length < 2) next.name = "כתבי שם מלא, לפחות שתי אותיות";
    if (!validPhone(form.phone)) next.phone = "כתבי מספר טלפון ישראלי תקין, למשל 0501234567";
    const email = form.email.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      next.email = "כתבי כתובת אימייל תקינה, או השאירי את השדה ריק";
    setErrors(next);
    if (next.name || next.phone || next.email) {
      document.getElementById(next.name ? "b-name" : next.phone ? "b-phone" : "b-email")?.focus();
      return;
    }
    if (siteKey && !token) {
      setErrors({ form: "בדיקת האבטחה עוד לא הסתיימה. המתיני רגע ונסי שוב." });
      return;
    }
    setPending(true);
    const areaLine = chosenAreas.length
      ? `אזורים לטיפול בלייזר: ${chosenAreas.map((a) => a.name).join(", ")}`
      : "";
    const notes = [areaLine, form.notes.trim()].filter(Boolean).join("\n").slice(0, 1000);
    const failed = "לא הצלחנו לשמור את התור. בדקי את החיבור לאינטרנט ונסי שוב.";
    // The server checks the visitor and then books; the database accepts bookings from the server only.
    const res = await book({
      data: {
        serviceId: service.id,
        start: slot.iso,
        name: form.name.trim(),
        phone: normPhone(form.phone),
        ...(notes ? { notes } : {}),
        ...(email ? { email } : {}),
        ...(token ? { token } : {}),
        ...(chosenAreas.some((a) => a.id)
          ? { areaIds: chosenAreas.filter((a) => a.id).map((a) => a.id) }
          : {}),
      },
    }).catch(() => ({ ok: false as const, code: "failed" as const }));
    setPending(false);
    if (!res.ok) {
      setToken(null);
      setRound((n) => n + 1); // a Turnstile token works once
      if (res.code === "taken") {
        setNotice("השעה נתפסה הרגע. בחרי שעה אחרת");
        setSlot(null);
        goStep(2, true);
        void qc.invalidateQueries({ queryKey: ["busy"] });
        void qc.invalidateQueries({ queryKey: ["busy-day"] });
      } else if (res.code === "login")
        setErrors({ form: "קביעת תור ללייזר פתוחה ללקוחות רשומות. התחברי ונסי שוב." });
      else
        setErrors({
          form:
            res.code === "invalid" && "message" in res && res.message
              ? res.message
              : res.code === "captcha"
                ? "בדיקת האבטחה לא עברה. נסי שוב."
                : res.code === "session"
                  ? "ההתחברות שלך פגה. התחברי מחדש ונסי שוב."
                  : res.code === "busy"
                    ? "בדיקת האבטחה אינה זמינה כרגע. נסי שוב בעוד רגע."
                    : failed,
        });
      return;
    }
    void qc.invalidateQueries({ queryKey: ["busy"] });
    void qc.invalidateQueries({ queryKey: ["my-appointments"] });
    setDone(res.appointment);
    // The assistant congratulates, only once the appointment is really saved.
    window.dispatchEvent(new Event(BOOKED_EVENT));
  }

  if (done)
    return (
      <section className="confirm-wrap">
        <img className="marble-bg" src={marble.url} alt="" width="1440" height="1152" />
        <motion.div
          className="gold-frame confirm-card"
          initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reducedMotion ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="confirm-logo">
            <SplashLogo id="done" />
          </div>
          <h1 ref={heading} tabIndex={-1}>
            התור נקבע
          </h1>
          <p>
            מחכה לך בקליניקה. <WinkFace />
          </p>
          <dl className="confirm-details">
            <div>
              <dt>טיפול</dt>
              <dd>{done.name}</dd>
            </div>
            <div>
              <dt>תאריך</dt>
              <dd>{fmtDate(done.start)}</dd>
            </div>
            <div>
              <dt>שעה</dt>
              <dd>
                <bdi>
                  {fmtTime(done.start)}–{fmtTime(done.end)}
                </bdi>
              </dd>
            </div>
            {done.price > 0 && (
              <div>
                <dt>מחיר</dt>
                <dd>
                  <bdi>{fmtPrice(done.price)}</bdi>
                </dd>
              </div>
            )}
            {clinicConfig.address && (
              <div>
                <dt>כתובת</dt>
                <dd>{clinicConfig.address}</dd>
              </div>
            )}
          </dl>
          <div className="confirm-actions">
            <button
              className="primary"
              onClick={() =>
                downloadIcs({
                  id: done.id,
                  title: `${done.name} בסברינה`,
                  start: done.start,
                  end: done.end,
                  description: `לצפייה וביטול: ${manageUrl(done.id, done.manageKey)}`,
                  ...(clinicConfig.address ? { location: clinicConfig.address } : {}),
                })
              }
            >
              <CalendarPlus size={19} />
              הוספה ליומן
            </button>
            <a
              className="secondary"
              target="_blank"
              rel="noreferrer"
              href={googleCalendarUrl({
                title: `${done.name} בסברינה`,
                start: done.start,
                end: done.end,
                description: `לצפייה וביטול: ${manageUrl(done.id, done.manageKey)}`,
                ...(clinicConfig.address ? { location: clinicConfig.address } : {}),
              })}
            >
              <ExternalLink size={18} />
              יומן Google
            </a>
            {clinicConfig.address && (
              <a
                className="secondary"
                target="_blank"
                rel="noreferrer"
                href={wazeLink(clinicConfig.address)}
              >
                <WazeIcon />
                ווייז
              </a>
            )}
            <Link to={user ? "/account" : "/"} className="secondary">
              {user ? "לתורים שלי" : "לדף הבית"}
            </Link>
          </div>
          {done.emailed && <p className="field-hint">אישור עם קישור לביטול נשלח למייל שלך.</p>}
          {form.email.trim() && !done.emailed && (
            <p role="alert" className="notice-warn">
              התור נשמר, אבל המייל עם האישור לא נשלח. שמרי את הקישור שלמטה.
            </p>
          )}
          {form.email.trim() && Date.parse(done.start) - Date.now() > 86400000 && (
            <p className="field-hint">נשלח לך תזכורת במייל 24 שעות לפני התור.</p>
          )}
          <p>
            <Link to="/manage" search={{ id: done.id, k: done.manageKey }} className="inline-link">
              צפייה או ביטול התור
            </Link>
          </p>
          {!user && (
            <p className="field-hint">
              רוצה לבטל או לשנות תורים בעצמך בפעם הבאה?{" "}
              <Link to="/auth" className="inline-link">
                פתחי חשבון
              </Link>
            </p>
          )}
          {isLaser(done.name) && (
            <div className="confirm-laser">
              <h2>לפני ואחרי טיפול לייזר</h2>
              <ol>
                {laserInstructions.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            </div>
          )}
        </motion.div>
      </section>
    );

  if (!services.length)
    return (
      <div className="page-wrap">
        <StateCard
          title="קביעת תורים אונליין תיפתח בקרוב"
          action={
            <Link to="/treatments" className="primary">
              לצפייה בטיפולים
            </Link>
          }
        >
          הקליניקה מעדכנת את הטיפולים, המחירים והשעות. חזרי לכאן בקרוב.
        </StateCard>
      </div>
    );

  const fullName = profileQ.data?.display_name || String(user?.user_metadata["display_name"] ?? "");
  const firstName = fullName.trim().split(/\s+/)[0];
  // Morning and evening are always shown; noon appears only when a time falls between them.
  const groups = (["בוקר", "צהריים", "ערב"] as const)
    .map((g) => ({ g: g as string, items: daySlots.filter((s) => groupOf(s) === g) }))
    .filter((x) => x.g !== "צהריים" || x.items.length);
  const has = (g: string | null | undefined) => groups.some((x) => x.g === g && x.items.length);
  const chosenPart = slot ? groupOf(slot) : null;
  const shownPart = [part, chosenPart].find(has) ?? groups.find((x) => x.items.length)?.g ?? null;
  const loadingSlots = step === 2 && (busyQ.isPending || !now);
  const lastPage = Math.max(0, Math.ceil(days.length / 7) - 1);
  const shownDay = days.findIndex((d) => d.date === (date ?? nearest?.date));
  const week = page ?? Math.max(0, Math.floor(shownDay / 7));
  const weekDays = days.slice(week * 7, week * 7 + 7);
  return (
    <div className="page-wrap booking">
      <div className={`booking-card step-${step}`}>
        <div className="booking-progress">
          <div className="booking-progress-track" aria-hidden="true">
            <motion.span
              initial={false}
              animate={{ scaleX: (step - 1) / 2 }}
              transition={{ duration: reducedMotion ? 0 : 0.9, ease: [0.65, 0, 0.35, 1] }}
            />
          </div>
          <ol className="steps" aria-label="שלבי קביעת התור">
            {stepNames.map((n, i) => (
              <li
                key={n}
                className={step === i + 1 ? "current" : step > i + 1 ? "past" : ""}
                aria-current={step === i + 1 ? "step" : undefined}
              >
                <span>{step > i + 1 ? <Check size={15} /> : i + 1}</span>
                {n}
              </li>
            ))}
          </ol>
        </div>
        <motion.div
          key={step}
          className={`booking-step ${moved.current ? "moved" : ""}`}
          initial={reducedMotion || !moved.current ? false : { opacity: 0, x: -18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.38, ease: [0.22, 1, 0.36, 1] }}
        >
          <h1 ref={heading} tabIndex={-1} className="booking-title">
            {step === 1 ? "איזה טיפול תרצי?" : step === 2 ? "מתי נוח לך?" : "כמה פרטים וסיימנו"}
          </h1>

          {step === 1 && (
            <div>
              {[splitFeatured(services)].map(({ featured, others }) => (
                <Fragment key="cards">
                  {[
                    { list: featured, big: true },
                    { list: others, big: false },
                  ].map(({ list, big }) => (
                    <div
                      key={String(big)}
                      className={`service-cards ${big ? "featured" : "compact"}`}
                    >
                      {list.map((s) => (
                        <article key={s.id} className="service-card">
                          {big && (
                            <span className="circle-art" aria-hidden="true">
                              <img src={cactus.url} alt="" width="120" height="125" />
                            </span>
                          )}
                          <h2>
                            <button
                              type="button"
                              className="pick"
                              onClick={() => pickService(s.id)}
                            >
                              {s.name}
                            </button>
                          </h2>
                          <div className="meta-row">
                            <span>
                              <Clock3 size={14} />
                              {isLaser(s.name) && areasOf(s.id)?.some((a) => a.minutes)
                                ? "לפי האזורים"
                                : `${s.duration_minutes} דקות`}
                            </span>
                            {!!s.price && (
                              <span>
                                <bdi>{fmtPrice(s.price)}</bdi>
                              </span>
                            )}
                          </div>
                          <div className="card-actions">
                            <button
                              id={`details-${s.id}`}
                              className="text-link"
                              onClick={() =>
                                void navigate({
                                  to: ".",
                                  search: (p) => ({ ...p, t: s.id }),
                                  resetScroll: false,
                                })
                              }
                            >
                              לפרטים<span className="sr-only"> על {s.name}</span>
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ))}
                </Fragment>
              ))}
            </div>
          )}

          {step === 2 && (
            <div className="when">
              {laser && (
                <button type="button" className="areas-line" onClick={openAreas}>
                  {chosenAreas.length ? (
                    <>
                      <span>אזורים: {chosenAreas.map((a) => a.name).join(", ")}</span>
                      <strong>שינוי</strong>
                    </>
                  ) : (
                    <strong>בחרי את אזורי הטיפול</strong>
                  )}
                </button>
              )}
              {notice && (
                <p role="alert" className="notice-error">
                  {notice}
                </p>
              )}
              {loadingSlots ? (
                <Loading rows={4} />
              ) : busyQ.isError ? (
                <StateCard
                  title="לא הצלחנו לטעון את השעות הפנויות"
                  action={
                    <button className="primary" onClick={() => void busyQ.refetch()}>
                      לנסות שוב
                    </button>
                  }
                >
                  בדקי את החיבור לאינטרנט.
                </StateCard>
              ) : !nearest ? (
                <StateCard title="אין כרגע תורים פנויים ב-60 הימים הקרובים">
                  נסי שוב בעוד כמה ימים.
                </StateCard>
              ) : (
                <div className={`when-grid ${date ? "picked" : ""}`}>
                  <div className="when-days">
                    <button
                      className="nearest"
                      onClick={() => {
                        pickDate(nearest.date);
                        setSlot(nearest.slots[0] ?? null);
                        setNotice(null);
                      }}
                    >
                      <Zap size={18} />
                      <span>
                        התור הפנוי הקרוב:{" "}
                        <strong>
                          {fmtDay(nearest.date)},{" "}
                          <bdi>{nearest.slots[0] ? fmtTime(nearest.slots[0].iso) : ""}</bdi>
                        </strong>
                      </span>
                    </button>
                    <div className="strip-head">
                      <h2>בחרי יום</h2>
                      <button
                        className="text-link"
                        aria-expanded={showCal}
                        onClick={() => setShowCal((v) => !v)}
                      >
                        <CalendarDays size={18} />
                        {showCal ? "תצוגת שבוע" : "לוח חודשי"}
                      </button>
                    </div>
                    {showCal ? (
                      <div className="cal-wrap">
                        <Calendar
                          mode="single"
                          dir="rtl"
                          locale={he}
                          // Today by the clinic's clock, not the device's.
                          {...(today ? { today: toLocal(today) } : {})}
                          components={{ DayButton: MonthDay }}
                          selected={date ? toLocal(date) : undefined}
                          onSelect={(d) => {
                            if (d) pickDate(fromLocal(d));
                          }}
                          disabled={(d) => !open.has(fromLocal(d))}
                          startMonth={toLocal(days[0]?.date ?? "1970-01-01")}
                          endMonth={toLocal(days[days.length - 1]?.date ?? "1970-01-01")}
                        />
                      </div>
                    ) : (
                      <div className="week-picker">
                        <div className="week-nav">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label="השבוע הקודם"
                            disabled={week === 0}
                            onClick={() => setPage(week - 1)}
                          >
                            <ChevronRight size={22} />
                          </button>
                          <strong aria-live="polite">
                            {weekDays.length > 0 && (
                              <bdi>
                                {fmtDayShort(weekDays[0]!.date)} –{" "}
                                {fmtDayShort(weekDays[weekDays.length - 1]!.date)}
                              </bdi>
                            )}
                          </strong>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label="השבוע הבא"
                            disabled={week === lastPage}
                            onClick={() => setPage(week + 1)}
                          >
                            <ChevronLeft size={22} />
                          </button>
                        </div>
                        <div className="day-strip" role="group" aria-label="ימים זמינים">
                          {weekDays.map((d) => (
                            <button
                              key={d.date}
                              disabled={!d.slots.length}
                              aria-pressed={d.date === date}
                              aria-label={`${d.date === today ? "היום, " : ""}${fmtDay(d.date)}${d.slots.length ? "" : ", אין תורים פנויים"}`}
                              className={[
                                d.date === date && "selected",
                                d.date === today && "is-today",
                              ]
                                .filter(Boolean)
                                .join(" ")}
                              onClick={() => pickDate(d.date)}
                            >
                              <Check className="selection-mark" size={12} aria-hidden="true" />
                              {d.date === today ? (
                                <span className="today-word">היום</span>
                              ) : (
                                <span>{fmtWeekday(d.date)}</span>
                              )}
                              <strong>{fmtDayShort(d.date)}</strong>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  {!date && <p className="when-hint">בחרי יום, והשעות הפנויות יופיעו כאן.</p>}
                  {date && (
                    <div className="times" aria-live="polite">
                      <button
                        type="button"
                        className="text-link back-to-days"
                        onClick={() => {
                          setPage(week);
                          setDate(null);
                          setSlot(null);
                          setNotice(null);
                        }}
                      >
                        <ChevronRight size={18} aria-hidden="true" />
                        לבחירת יום אחר
                      </button>
                      <h2>
                        {date === today && "היום, "}
                        {fmtDay(date)}
                      </h2>
                      {dayQ.isPending ? (
                        <Loading rows={2} />
                      ) : !shownPart ? (
                        <p>אין שעות פנויות ביום הזה. בחרי יום אחר.</p>
                      ) : (
                        <>
                          <div className="part-tabs" role="group" aria-label="חלק היום">
                            {groups.map(({ g, items }) => (
                              <button
                                key={g}
                                type="button"
                                disabled={!items.length}
                                aria-pressed={g === shownPart}
                                onClick={() => setPart(g)}
                              >
                                <span>{g}</span>
                                {slot && g === chosenPart && (
                                  <small>
                                    נבחרה <bdi>{fmtTime(slot.iso)}</bdi>
                                  </small>
                                )}
                              </button>
                            ))}
                          </div>
                          <div className="time-grid" role="group" aria-label={shownPart}>
                            {groups
                              .find((x) => x.g === shownPart)
                              ?.items.map((s) => (
                                <button
                                  key={s.iso}
                                  aria-pressed={slot?.iso === s.iso}
                                  className={slot?.iso === s.iso ? "selected" : ""}
                                  onClick={() => {
                                    setSlot(s);
                                    setPart(shownPart);
                                    setNotice(null);
                                  }}
                                >
                                  <Check className="selection-mark" size={14} aria-hidden="true" />
                                  <bdi>{fmtTime(s.iso)}</bdi>
                                </button>
                              ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <form id="booking-form" className="form-card" onSubmit={submit} noValidate>
              <Field
                id="b-name"
                label="שם מלא"
                value={form.name}
                onChange={(v) => setForm((f) => ({ ...f, name: v }))}
                error={errors.name}
                autoComplete="name"
                required
                maxLength={100}
              />
              <Field
                id="b-phone"
                label="טלפון נייד"
                value={form.phone}
                onChange={(v) => setForm((f) => ({ ...f, phone: v }))}
                error={errors.phone}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
                required
                maxLength={20}
              />
              <Field
                id="b-email"
                label="אימייל (לא חובה)"
                value={form.email}
                onChange={(v) => setForm((f) => ({ ...f, email: v }))}
                error={errors.email}
                type="email"
                inputMode="email"
                autoComplete="email"
                dir="ltr"
                maxLength={254}
                hint="לאישור במייל, קישור לביטול ותזכורת לפני התור"
              />
              <Field
                id="b-notes"
                label="הערות (לא חובה)"
                value={form.notes}
                onChange={(v) => setForm((f) => ({ ...f, notes: v }))}
                textarea
                maxLength={1000}
                hint="אין צורך לכתוב כאן מידע רפואי"
              />
              {siteKey && <Turnstile siteKey={siteKey} round={round} onToken={setToken} />}
              {errors.form && (
                <p role="alert" className="notice-error">
                  {errors.form}
                </p>
              )}
              <p className="field-hint">
                הפרטים משמשים לניהול התור בלבד.{" "}
                <Link to="/privacy" className="inline-link">
                  מדיניות פרטיות
                </Link>{" "}
                ·{" "}
                <Link to="/accessibility" className="inline-link">
                  הצהרת נגישות
                </Link>
              </p>
            </form>
          )}
        </motion.div>

        {service && (
          <div className="summary-bar" role="region" aria-label="סיכום התור">
            <div className="summary-text">
              <strong>{service.name}</strong>
              <span>
                {duration} דקות
                {!!service.price && (
                  <>
                    {" "}
                    · <bdi>{fmtPrice(service.price)}</bdi>
                  </>
                )}
                {slot ? (
                  <>
                    {" "}
                    · {fmtDay(date ?? "")}, <bdi>{fmtTime(slot.iso)}</bdi>
                  </>
                ) : null}
              </span>
            </div>
            <div className="summary-actions">
              {step > 1 && (
                <button className="secondary" onClick={goBack}>
                  <ArrowRight size={17} />
                  חזרה
                </button>
              )}
              {step === 2 && (
                <button
                  className="primary"
                  disabled={!slot}
                  onClick={() => (laser && !chosenAreas.length ? openAreas() : goStep(3))}
                >
                  המשך
                  <ArrowLeft size={17} />
                </button>
              )}
              {step === 3 && (
                <button
                  className="primary"
                  type="submit"
                  form="booking-form"
                  disabled={pending}
                  aria-busy={pending}
                >
                  {pending ? "שומרת…" : "קביעת התור"}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
      <LaserAreas
        open={!!search.a}
        greeting={`היי${firstName ? ` ${firstName}` : ""}, ${dayGreeting()} :)`}
        service={services.find((s) => s.id === search.a) ?? null}
        areas={search.a ? areasOf(search.a) : null}
        chosen={areas}
        signedIn={ready ? !!user : null}
        onChange={setAreas}
        onClose={closeAreas}
        onDone={confirmAreas}
      />
      <TreatmentModal
        returnFocusId={lastT.current ? `details-${lastT.current}` : undefined}
        service={services.find((s) => s.id === search.t) ?? null}
        open={!!search.t}
        onClose={closeModal}
        mode="select"
        onSelect={(s) => pickService(s.id, true)}
      />
    </div>
  );
}
