// What a visitor sees while the site is in development: the entrance, a short message and a request for access.
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Field, marble } from "@/components/clinic";
import { HeroLogo } from "@/components/hero-logo";
import { Turnstile } from "@/components/turnstile";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { getBookingConfig } from "@/lib/booking.functions";
import { requestAccess } from "@/lib/site-access.functions";

export function DevGate() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <section className="hero dev-gate">
      <img className="marble-bg" src={marble.url} alt="" width="1440" height="1152" />
      <span className="dev-bsd">בס״ד</span>
      <div className="hero-content">
        <p className="hero-kicker">
          <span />
          קוסמטיקה פרא רפואית
          <span />
        </p>
        <HeroLogo />
        <h1>האתר בפיתוח…</h1>
        <p>יש למה לחכות, עם העיצוב של האתר…</p>
        {open ? (
          <RequestForm />
        ) : (
          <button type="button" className="secondary dev-request" onClick={() => setOpen(true)}>
            שליחת בקשה לגישה
          </button>
        )}
        <div className="hero-note">
          {user ? (
            <>
              החשבון <bdi dir="ltr">{user.email}</bdi> עדיין לא אושר לצפייה.{" "}
              <button
                type="button"
                className="inline-link"
                onClick={() => void supabase.auth.signOut()}
              >
                יציאה מהחשבון
              </button>
            </>
          ) : (
            <Link to="/auth" search={{ redirect: "/" }} className="inline-link">
              כניסה למאושרים
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

function RequestForm() {
  const send = useServerFn(requestAccess);
  const config = useQuery({ queryKey: ["booking-config"], queryFn: () => getBookingConfig() });
  const siteKey = config.data?.turnstileSiteKey;
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const [error, setError] = useState<{ email?: string; form?: string }>({});
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError({ email: "כתבי כתובת אימייל תקינה" });
      return;
    }
    setError({});
    setPending(true);
    const res = await send({
      data: { email: email.trim(), name: name.trim(), ...(token ? { token } : {}) },
    }).catch(() => "busy" as const);
    setPending(false);
    setRound((n) => n + 1); // a Turnstile token works once
    if (res === "ok") setSent(true);
    else
      setError({
        form:
          res === "captcha"
            ? "לא הצלחנו לוודא שאת לא רובוט. נסי שוב."
            : "לא הצלחנו לשלוח כרגע. נסי שוב בעוד כמה דקות.",
      });
  }

  if (sent)
    return (
      <div className="form-card compact dev-form" role="status">
        <p>הבקשה התקבלה. אחרי אישור יגיע למייל שלך קישור כניסה.</p>
      </div>
    );
  return (
    <form className="form-card compact dev-form" onSubmit={submit} noValidate>
      <Field
        id="g-name"
        label="שם"
        value={name}
        onChange={setName}
        autoComplete="name"
        maxLength={60}
      />
      <Field
        id="g-email"
        label="אימייל"
        value={email}
        onChange={setEmail}
        error={error.email}
        type="email"
        inputMode="email"
        autoComplete="email"
        dir="ltr"
        required
        maxLength={254}
      />
      {siteKey && <Turnstile siteKey={siteKey} round={round} onToken={setToken} />}
      {error.form && (
        <p role="alert" className="notice-error">
          {error.form}
        </p>
      )}
      <button className="primary" type="submit" disabled={pending} aria-busy={pending}>
        {pending ? "שולחת…" : "שליחת הבקשה"}
      </button>
      <Link to="/privacy" className="inline-link">
        מדיניות פרטיות
      </Link>
    </form>
  );
}
