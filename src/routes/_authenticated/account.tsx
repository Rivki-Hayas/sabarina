import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { reportMyCancellation } from "@/lib/manage.functions";
import { useEffect, useState, type FormEvent } from "react";
import { CalendarPlus, Clock3, LayoutDashboard, MapPin, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { ContactButton, Field, Loading, StateCard, wordmark } from "@/components/clinic";
import { Modal } from "@/components/modal";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyAccount } from "@/lib/clinic.functions";
import { syncAppointmentReminder } from "@/lib/reminders.functions";
import { isLaser, pageHead } from "@/lib/clinic-config";
import { useClinic } from "@/hooks/use-clinic";
import { dayGreeting, downloadIcs, fmtDate, fmtTime, normPhone, validPhone } from "@/lib/time";

export const Route = createFileRoute("/_authenticated/account")({
  head: () =>
    pageHead(
      "החשבון שלי | סברינה",
      "התורים שלך בסברינה: תורים קרובים, היסטוריה, ביטול וקביעה חוזרת.",
    ),
  component: Account,
});

type Appt = {
  id: string;
  service_id: string;
  service_name: string;
  service_active: boolean;
  start_time: string;
  end_time: string;
  status: string;
};
const DAY = 86400000;

function Account() {
  const clinicConfig = useClinic();
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const removeAccount = useServerFn(deleteMyAccount);
  const syncReminder = useServerFn(syncAppointmentReminder);
  const reportCancel = useServerFn(reportMyCancellation);
  const [tab, setTab] = useState<"upcoming" | "history">("upcoming");
  const [cancel, setCancel] = useState<Appt | null>(null);
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const apptQ = useQuery({
    queryKey: ["my-appointments", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_appointments");
      if (error) throw error;
      return data as Appt[];
    },
  });
  const profileQ = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("display_name,phone")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const adminQ = useQuery({
    queryKey: ["is-admin", user.id],
    queryFn: async () => {
      const { data } = await supabase.rpc("is_admin");
      return !!data;
    },
  });

  // A move or cancellation made by the clinic shows up here straight away.
  useEffect(() => {
    const ch = supabase
      .channel(`my-appts-${user.id}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "appointments",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          setNow(Date.now());
          void qc.invalidateQueries({ queryKey: ["my-appointments", user.id] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [qc, user.id]);

  const all = apptQ.data ?? [];
  const upcoming = all
    .filter((a) => a.status === "confirmed" && Date.parse(a.end_time) > now)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
  const history = all.filter((a) => !upcoming.includes(a));
  const next = upcoming[0];
  const name = profileQ.data?.display_name?.trim();
  const ics = (a: Appt) =>
    downloadIcs({
      id: a.id,
      title: `${a.service_name} בסברינה`,
      start: a.start_time,
      end: a.end_time,
      ...(clinicConfig.address ? { location: clinicConfig.address } : {}),
    });

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }
  async function doCancel() {
    if (!cancel || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("cancel_my_appointment", { appointment_id: cancel.id });
    setBusy(false);
    if (error) {
      toast.error(error.code === "22023" ? error.message : "לא הצלחנו לבטל את התור. נסי שוב.");
      return;
    }
    void syncReminder({ data: { appointmentId: cancel.id } }).catch(() => undefined);
    void reportCancel({ data: { appointmentId: cancel.id } }).catch(() => undefined);
    setCancel(null);
    toast.success("התור בוטל");
    void qc.invalidateQueries({ queryKey: ["my-appointments", user.id] });
  }
  async function doDelete() {
    if (busy) return;
    setBusy(true);
    try {
      await removeAccount();
      await qc.cancelQueries();
      qc.clear();
      await supabase.auth.signOut();
      toast.success("החשבון נמחק");
      void navigate({ to: "/", replace: true });
    } catch {
      toast.error("לא הצלחנו למחוק את החשבון. נסי שוב מאוחר יותר.");
    }
    setBusy(false);
  }

  const row = (a: Appt, past: boolean) => {
    const canCancel = !past && Date.parse(a.start_time) - now >= DAY;
    return (
      <li key={a.id} className="appt-row">
        <div>
          <strong>{a.service_name}</strong>
          <span>
            {fmtDate(a.start_time)} · <bdi>{fmtTime(a.start_time)}</bdi>
          </span>
          {a.status === "cancelled" && <span className="badge-cancelled">בוטל</span>}
          {isLaser(a.service_name) && (
            <Link to="/" hash="laser" className="inline-link">
              הנחיות לטיפול לייזר
            </Link>
          )}
        </div>
        <div className="row-actions">
          {a.service_active && (
            <Link to="/booking" search={{ service: a.service_id }} className="secondary row-btn">
              <RotateCcw size={16} />
              לקבוע שוב
            </Link>
          )}
          {!past &&
            (canCancel ? (
              <button className="secondary row-btn danger" onClick={() => setCancel(a)}>
                <X size={16} />
                ביטול התור
              </button>
            ) : (
              <div className="late-box">
                <Clock3 size={20} aria-hidden="true" />
                <p>
                  <strong>התור בעוד פחות מ-24 שעות</strong>
                  <span>לביטול או שינוי צרי קשר</span>
                </p>
                <ContactButton
                  label="יצירת קשר"
                  className="secondary row-btn"
                  subject={`שינוי תור ${a.service_name}`}
                />
              </div>
            ))}
        </div>
      </li>
    );
  };

  return (
    <div className="page-wrap account">
      <div className="account-head">
        <span className="eyebrow">החשבון שלי</span>
        <div className="account-hello">
          <h1>
            {dayGreeting(now)}
            {name ? (
              <>
                , <span className="gold-name">{name}</span>
              </>
            ) : null}
          </h1>
          {adminQ.data && (
            <Link to="/admin/schedule" className="primary admin-entry">
              <LayoutDashboard size={18} />
              אזור ניהול
            </Link>
          )}
        </div>
        {/* The manager stays signed in: only customers get a sign-out button. */}
        {adminQ.data === false && (
          <button className="text-link" onClick={() => void signOut()}>
            התנתקות
          </button>
        )}
      </div>

      {apptQ.isPending ? (
        <Loading />
      ) : apptQ.isError ? (
        <StateCard
          title="לא הצלחנו לטעון את התורים שלך"
          action={
            <button className="primary" onClick={() => void apptQ.refetch()}>
              לנסות שוב
            </button>
          }
        >
          בדקי את החיבור לאינטרנט.
        </StateCard>
      ) : (
        <>
          {next ? (
            <div className="gold-frame next-card">
              <span className="eyebrow">התור הקרוב שלך</span>
              <h2>{next.service_name}</h2>
              <p className="next-when">
                {fmtDate(next.start_time)} · <bdi>{fmtTime(next.start_time)}</bdi>
              </p>
              <div className="confirm-actions">
                <button className="primary" onClick={() => ics(next)}>
                  <CalendarPlus size={19} />
                  הוספה ליומן
                </button>
                {clinicConfig.address && (
                  <a
                    className="secondary"
                    target="_blank"
                    rel="noreferrer"
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clinicConfig.address)}`}
                  >
                    <MapPin size={18} />
                    ניווט
                  </a>
                )}
              </div>
              <img
                className="card-logo"
                src={wordmark.url}
                width="120"
                height="30"
                alt="סברינה"
                loading="lazy"
              />
            </div>
          ) : (
            <StateCard
              title="אין לך תור קרוב"
              action={
                <Link to="/booking" className="primary">
                  קביעת תור
                </Link>
              }
            />
          )}
          <div className="seg account-tabs" role="group" aria-label="התורים שלי">
            <button aria-pressed={tab === "upcoming"} onClick={() => setTab("upcoming")}>
              התורים שלי ({upcoming.length})
            </button>
            <button aria-pressed={tab === "history"} onClick={() => setTab("history")}>
              היסטוריה ({history.length})
            </button>
          </div>
          {(tab === "upcoming" ? upcoming : history).length ? (
            <ul className="appt-list">
              {(tab === "upcoming" ? upcoming : history).map((a) => row(a, tab === "history"))}
            </ul>
          ) : (
            <p className="muted-center">
              {tab === "upcoming" ? "אין תורים קרובים." : "עוד אין היסטוריית תורים."}
            </p>
          )}
        </>
      )}

      <section className="account-settings">
        <h2>הפרטים שלי</h2>
        <p>
          <bdi>{user.email}</bdi>
          {profileQ.data?.phone ? (
            <>
              {" "}
              · <bdi>{profileQ.data.phone}</bdi>
            </>
          ) : null}
        </p>
        <div className="row-actions">
          <button className="secondary" onClick={() => setEdit(true)}>
            עריכת פרטים
          </button>
          <button className="text-link danger" onClick={() => setDel(true)}>
            מחיקת החשבון
          </button>
        </div>
      </section>

      <Modal
        open={!!cancel}
        onOpenChange={(o) => {
          if (!o) setCancel(null);
        }}
        title="לבטל את התור?"
        description={
          cancel
            ? `${cancel.service_name}, ${fmtDate(cancel.start_time)} בשעה ${fmtTime(cancel.start_time)}`
            : ""
        }
        footer={
          <div className="modal-actions">
            <button className="primary danger-bg" disabled={busy} onClick={() => void doCancel()}>
              {busy ? "מבטלת…" : "כן, לבטל"}
            </button>
            <button className="secondary" onClick={() => setCancel(null)}>
              להשאיר את התור
            </button>
          </div>
        }
      >
        <p>אחרי הביטול השעה תתפנה ללקוחות אחרות. תוכלי לקבוע תור חדש בכל רגע.</p>
      </Modal>
      <Modal
        open={del}
        onOpenChange={setDel}
        title="למחוק את החשבון?"
        footer={
          <div className="modal-actions">
            <button className="primary danger-bg" disabled={busy} onClick={() => void doDelete()}>
              {busy ? "מוחקת…" : "מחיקת החשבון"}
            </button>
            <button className="secondary" onClick={() => setDel(false)}>
              ביטול
            </button>
          </div>
        }
      >
        <p>
          החשבון, האימייל והפרטים השמורים יימחקו ולא יהיה אפשר לשחזר אותם. תורים שכבר נקבעו נשארים
          ביומן הקליניקה בלי קישור לחשבון. אם יש לך תור עתידי שאינך רוצה, בטלי אותו קודם.
        </p>
      </Modal>
      {edit && (
        <EditProfile
          userId={user.id}
          initial={{ name: profileQ.data?.display_name ?? "", phone: profileQ.data?.phone ?? "" }}
          onClose={() => setEdit(false)}
        />
      )}
    </div>
  );
}

function EditProfile({
  userId,
  initial,
  onClose,
}: {
  userId: string;
  initial: { name: string; phone: string };
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [pending, setPending] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (f.name.trim().length < 2) next.name = "כתבי שם מלא";
    if (!validPhone(f.phone)) next.phone = "כתבי מספר טלפון ישראלי תקין";
    setErrors(next);
    if (next.name || next.phone || pending) return;
    setPending(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: f.name.trim(), phone: normPhone(f.phone) })
      .eq("id", userId);
    setPending(false);
    if (error) {
      toast.error("לא הצלחנו לשמור. נסי שוב.");
      return;
    }
    toast.success("הפרטים נשמרו");
    void qc.invalidateQueries({ queryKey: ["profile", userId] });
    onClose();
  }
  return (
    <Modal
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title="עריכת פרטים"
      footer={
        <div className="modal-actions">
          <button className="primary" type="submit" form="profile-form" disabled={pending}>
            {pending ? "שומרת…" : "שמירה"}
          </button>
          <button className="secondary" onClick={onClose}>
            ביטול
          </button>
        </div>
      }
    >
      <form id="profile-form" onSubmit={submit} noValidate>
        <Field
          id="p-name"
          label="שם מלא"
          value={f.name}
          onChange={(v) => setF((p) => ({ ...p, name: v }))}
          error={errors.name}
          autoComplete="name"
          required
          maxLength={100}
        />
        <Field
          id="p-phone"
          label="טלפון נייד"
          value={f.phone}
          onChange={(v) => setF((p) => ({ ...p, phone: v }))}
          error={errors.phone}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          required
          maxLength={20}
        />
      </form>
    </Modal>
  );
}
