import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mail } from "lucide-react";
import { Loading, StateCard } from "@/components/clinic";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/clinic-config";
import { useClinic } from "@/hooks/use-clinic";
import { isSameBooking, reminderKey } from "@/lib/reminder-plan";
import { getFailedDeliveries } from "@/lib/reminders.functions";
import { fmtDate, fmtTime } from "@/lib/time";

export const Route = createFileRoute("/_authenticated/admin/reminders")({
  staticData: { sitemap: false },
  head: () => pageHead("תזכורות ללקוחות | סברינה", "ניהול תזכורות במייל לפני התור."),
  component: Reminders,
});

const DAY = 86_400_000;
type Fail = {
  id: string;
  reason: string;
  created_at: string;
  appointments: {
    customer_name: string;
    start_time: string;
    reminder_key: string | null;
    status: string;
  } | null;
};
const EVENT: Record<string, string> = {
  rejected: "נדחה על ידי שרת הדואר",
  bounced: "חזר, הכתובת אינה מקבלת דואר",
  complained: "סומן כדואר זבל",
  suppressed: "לא נשלח, הנמענת ביקשה להפסיק או שהכתובת חסומה",
};
type Row = {
  id: string;
  customer_name: string;
  customer_email: string | null;
  service_id: string;
  status: string;
  start_time: string;
  reminder_key: string | null;
  services: { name: string } | null;
};

function stateOf(r: Row, now: number, address: string) {
  if (!r.customer_email) return "אין כתובת אימייל";
  const sendAt = Date.parse(r.start_time) - DAY;
  const old =
    isSameBooking(r, r.reminder_key) && r.reminder_key !== reminderKey(r, address)
      ? " · הוכנה לפני העדכון האחרון, ייתכן שעם הכתובת הקודמת"
      : "";
  if (sendAt <= now)
    return r.reminder_key
      ? `התזכורת יצאה לשליחה${old}`
      : "התור נקבע פחות מ-24 שעות מראש, בלי תזכורת";
  return r.reminder_key
    ? `תישלח ב-${fmtDate(sendAt)}, ${fmtTime(sendAt)}${old}`
    : "תתוזמן אוטומטית בימים הקרובים";
}

function Reminders() {
  const { address } = useClinic();
  const q = useQuery({
    queryKey: ["admin", "reminders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select(
          "id,customer_name,customer_email,service_id,status,start_time,reminder_key,services(name)",
        )
        .eq("status", "confirmed")
        .gt("start_time", new Date().toISOString())
        .order("start_time")
        .limit(200);
      if (error) throw error;
      return { rows: data as unknown as Row[], now: Date.now() };
    },
  });
  const loadDeliveries = useServerFn(getFailedDeliveries);
  const statusQ = useQuery({
    queryKey: ["admin", "reminders", "status"],
    queryFn: async () => {
      const since = new Date(Date.now() - 30 * DAY).toISOString();
      const [run, fails, deliveries] = await Promise.all([
        supabase
          .from("reminder_runs")
          .select("ran_at,checked,scheduled,failed,error")
          .order("ran_at", { ascending: false })
          .limit(1),
        supabase
          .from("reminder_failures")
          .select("id,reason,created_at,appointments(customer_name,start_time,reminder_key,status)")
          .gte("created_at", since)
          .order("created_at", { ascending: false })
          .limit(100),
        loadDeliveries().catch(() => ({
          available: false,
          items: [] as { at: string; recipient: string; event: string; detail: string }[],
        })),
      ]);
      if (run.error) throw run.error;
      if (fails.error) throw fails.error;
      return { run: run.data[0] ?? null, fails: fails.data as unknown as Fail[], deliveries };
    },
  });
  // A failure matters only while the appointment is still ahead, confirmed and without a held reminder.
  const openFails = (statusQ.data?.fails ?? []).filter(
    (f, i, all) =>
      f.appointments &&
      f.appointments.status === "confirmed" &&
      !f.appointments.reminder_key &&
      Date.parse(f.appointments.start_time) > Date.now() &&
      all.findIndex(
        (x) =>
          x.appointments?.start_time === f.appointments?.start_time &&
          x.appointments?.customer_name === f.appointments?.customer_name,
      ) === i,
  );
  const run = statusQ.data?.run ?? null;
  const rows = q.data?.rows ?? [];
  const withEmail = rows.filter((r) => r.customer_email).length;
  return (
    <div className="admin-page">
      <div className="admin-head">
        <h1>תזכורות ללקוחות</h1>
      </div>
      <p className="admin-note">
        תזכורת במייל לפני התור, כדי לצמצם שיחות ולתת ללקוחות להתנהל בעצמן.
      </p>
      <section className="form-card" aria-labelledby="reminder-status">
        <h2 id="reminder-status">תזכורת במייל 24 שעות לפני התור</h2>
        <p>
          כל לקוחה שמסרה כתובת אימייל בקביעת התור מקבלת תזכורת אחת, 24 שעות לפני התור. ביטול תור
          מבטל את התזכורת שלו, והזזת תור מעדכנת אותה.
        </p>
        <p>
          המיילים נשלחים מהכתובת <bdi>noreply@sabarina.app</bdi>. מצב אימות הכתובת ומיילים שנשלחו
          מופיעים ב-Lovable תחת ״עוד ← מיילים״.
        </p>
        <p className="admin-note">
          לקוחה שלא מסרה אימייל, או שקבעה תור פחות מ-24 שעות מראש, לא מקבלת תזכורת.
        </p>
        <Link to="/admin/schedule" className="secondary">
          ללוח התורים
        </Link>
      </section>
      <section className="admin-section" aria-labelledby="reminder-health">
        <h2 id="reminder-health">מצב השליחה</h2>
        {statusQ.isPending ? (
          <Loading rows={2} />
        ) : statusQ.isError ? (
          <StateCard
            title="לא הצלחנו לטעון את מצב השליחה"
            action={
              <button className="primary" onClick={() => void statusQ.refetch()}>
                לנסות שוב
              </button>
            }
          />
        ) : (
          <>
            <dl className="confirm-details status-list">
              <div>
                <dt>ריצה אחרונה</dt>
                <dd>
                  {run ? (
                    <>
                      {fmtDate(run.ran_at)}, <bdi>{fmtTime(run.ran_at)}</bdi>
                      {run.error
                        ? " · הריצה נכשלה"
                        : ` · נבדקו ${run.checked}, תוזמנו ${run.scheduled}${run.failed ? `, נכשלו ${run.failed}` : ""}`}
                    </>
                  ) : (
                    "עוד לא רצה מאז שהמעקב הופעל"
                  )}
                </dd>
              </div>
            </dl>
            {run && Date.now() - Date.parse(run.ran_at) > 36 * 3_600_000 && (
              <p role="alert" className="notice-warn">
                הבדיקה היומית לא רצה ביממה האחרונה. תזכורות לתורים רחוקים עלולות להתעכב.
              </p>
            )}
            <h3 className="status-sub">שליחות שנכשלו</h3>
            {!openFails.length && !statusQ.data.deliveries.items.length ? (
              <div className="empty-note">
                <Mail size={26} aria-hidden="true" />
                <p>
                  {statusQ.data.deliveries.available
                    ? "אין שליחות שנכשלו ב-30 הימים האחרונים."
                    : "אין תזמונים שנכשלו. יומן המסירה אינו זמין כרגע."}
                </p>
              </div>
            ) : (
              <ul className="appt-list">
                {openFails.map((f) => (
                  <li key={f.id} className="appt-row">
                    <div>
                      <strong>{f.appointments?.customer_name}</strong>
                      <span>
                        תור ב-{fmtDate(f.appointments?.start_time ?? f.created_at)},{" "}
                        <bdi>{fmtTime(f.appointments?.start_time ?? f.created_at)}</bdi>
                      </span>
                    </div>
                    <span>התזכורת לא תוזמנה, ננסה שוב בבדיקה היומית</span>
                  </li>
                ))}
                {statusQ.data.deliveries.items.map((d, i) => (
                  <li key={`${d.at}-${i}`} className="appt-row">
                    <div>
                      <strong>
                        <bdi>{d.recipient}</bdi>
                      </strong>
                      <span>
                        {fmtDate(d.at)}, <bdi>{fmtTime(d.at)}</bdi>
                      </span>
                    </div>
                    <span>{EVENT[d.event] ?? d.event}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>
      <section className="admin-section" aria-labelledby="reminder-list">
        <h2 id="reminder-list">תורים קרובים ותזכורות</h2>
        {q.isPending ? (
          <Loading rows={3} />
        ) : q.isError ? (
          <StateCard
            title="לא הצלחנו לטעון את התורים"
            action={
              <button className="primary" onClick={() => void q.refetch()}>
                לנסות שוב
              </button>
            }
          >
            בדקי את החיבור לאינטרנט.
          </StateCard>
        ) : !rows.length ? (
          <div className="empty-note">
            <Mail size={26} aria-hidden="true" />
            <p>אין תורים עתידיים.</p>
          </div>
        ) : (
          <>
            <p className="admin-note" role="status">
              {rows.length} תורים עתידיים, מתוכם {withEmail} עם כתובת אימייל.
            </p>
            <ul className="appt-list" style={{ listStyle: "none", padding: 0 }}>
              {rows.map((r) => (
                <li key={r.id} className="appt-row">
                  <div>
                    <strong>{r.customer_name}</strong>
                    <span>
                      {r.services?.name ?? "טיפול"} · {fmtDate(r.start_time)},{" "}
                      <bdi>{fmtTime(r.start_time)}</bdi>
                    </span>
                  </div>
                  <span>{stateOf(r, q.data?.now ?? 0, address)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
