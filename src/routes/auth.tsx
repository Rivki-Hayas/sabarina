import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Field, Loading } from "@/components/clinic";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { pageHead } from "@/lib/clinic-config";
import { normPhone, validPhone } from "@/lib/time";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { redirect?: string } => {
    const r = s["redirect"];
    return typeof r === "string" && r.startsWith("/") && !r.startsWith("//") ? { redirect: r } : {};
  },
  head: () =>
    pageHead(
      "כניסה והרשמה | סברינה",
      "כניסה לחשבון הלקוחה בסברינה: התורים שלך, ביטול וקביעה חוזרת.",
    ),
  component: AuthPage,
});

type Mode = "login" | "signup" | "forgot";
type Errors = { name?: string; phone?: string; email?: string; password?: string; form?: string };
export function authError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "האימייל או הסיסמה אינם נכונים";
  if (m.includes("not confirmed"))
    return "עוד לא אישרת את כתובת האימייל. חפשי את המייל ששלחנו ולחצי על הקישור.";
  if (m.includes("already registered")) return "כבר יש חשבון עם האימייל הזה. נסי להיכנס.";
  if (m.includes("password"))
    return "הסיסמה חלשה מדי או שהופיעה בדליפת סיסמאות. בחרי סיסמה אחרת, לפחות 8 תווים.";
  if (m.includes("rate") || m.includes("seconds")) return "יותר מדי ניסיונות. המתיני דקה ונסי שוב.";
  return "משהו השתבש. בדקי את החיבור לאינטרנט ונסי שוב.";
}

function AuthPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const navigate = useNavigate();
  const { user, ready } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  // Arriving from the management area: a manager sign-in, with no sign-up offered.
  const manager = !!search.redirect?.startsWith("/admin");
  const [f, setF] = useState({ name: "", phone: "", email: "", password: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  useEffect(() => {
    if (!ready || !user) return;
    if (search.redirect) router.history.push(search.redirect);
    else void navigate({ to: "/account", replace: true });
  }, [ready, user, search.redirect, router, navigate]);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const change = (m: Mode) => {
    setMode(m);
    setErrors({});
    setSent(null);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const next: Errors = {};
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) next.email = "כתבי כתובת אימייל תקינה";
    if (mode !== "forgot" && f.password.length < 8) next.password = "הסיסמה צריכה לפחות 8 תווים";
    if (mode === "signup" && f.name.trim().length < 2) next.name = "כתבי שם מלא";
    if (mode === "signup" && !validPhone(f.phone)) next.phone = "כתבי מספר טלפון ישראלי תקין";
    setErrors(next);
    if (Object.keys(next).length) return;
    setPending(true);
    const email = f.email.trim();
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password: f.password });
      if (error) setErrors({ form: authError(error.message) });
    } else if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: f.password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { display_name: f.name.trim(), phone: normPhone(f.phone) },
        },
      });
      if (error) setErrors({ form: authError(error.message) });
      else if (!data.session)
        setSent("שלחנו לך מייל לאישור הכתובת. לחצי על הקישור שבו, ואז תוכלי להיכנס.");
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) setErrors({ form: authError(error.message) });
      else setSent("אם יש חשבון עם הכתובת הזו, שלחנו אליה קישור לבחירת סיסמה חדשה.");
    }
    setPending(false);
  }

  if (!ready || user)
    return (
      <div className="page-wrap narrow">
        <Loading />
      </div>
    );
  return (
    <div className="page-wrap narrow">
      <div className="section-heading">
        <span className="eyebrow">{manager ? "אזור הניהול" : "החשבון שלי"}</span>
        <h1>
          {mode === "forgot"
            ? "שכחתי סיסמה"
            : manager
              ? "כניסת מנהלת"
              : mode === "login"
                ? "כניסה"
                : "הרשמה"}
        </h1>
        <p>
          {mode === "forgot"
            ? "נשלח לך קישור לבחירת סיסמה חדשה."
            : manager
              ? "הכניסה עם האימייל והסיסמה של מנהלת הקליניקה."
              : "בחשבון תראי את התורים שלך ותוכלי לבטל ולקבוע שוב. לקביעת תור לא חייבים להירשם."}
        </p>
      </div>
      {mode !== "forgot" && !manager && (
        <div className="seg" role="group" aria-label="כניסה או הרשמה">
          <button aria-pressed={mode === "login"} onClick={() => change("login")}>
            כניסה
          </button>
          <button aria-pressed={mode === "signup"} onClick={() => change("signup")}>
            הרשמה
          </button>
        </div>
      )}
      {sent ? (
        <div className="form-card" role="status">
          <p>{sent}</p>
          <button className="text-link" onClick={() => change("login")}>
            חזרה לכניסה
          </button>
        </div>
      ) : (
        <form className="form-card" onSubmit={submit} noValidate>
          {mode === "signup" && (
            <>
              <Field
                id="a-name"
                label="שם מלא"
                value={f.name}
                onChange={set("name")}
                error={errors.name}
                autoComplete="name"
                required
                maxLength={100}
              />
              <Field
                id="a-phone"
                label="טלפון נייד"
                value={f.phone}
                onChange={set("phone")}
                error={errors.phone}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
                required
                maxLength={20}
              />
            </>
          )}
          <Field
            id="a-email"
            label="אימייל"
            value={f.email}
            onChange={set("email")}
            error={errors.email}
            type="email"
            inputMode="email"
            autoComplete="email"
            dir="ltr"
            required
          />
          {mode !== "forgot" && (
            <Field
              id="a-pass"
              label="סיסמה"
              value={f.password}
              onChange={set("password")}
              error={errors.password}
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              dir="ltr"
              required
              hint={mode === "signup" ? "לפחות 8 תווים" : undefined}
            />
          )}
          {errors.form && (
            <p role="alert" className="notice-error">
              {errors.form}
            </p>
          )}
          <button className="primary wide" type="submit" disabled={pending} aria-busy={pending}>
            {pending
              ? "רגע…"
              : mode === "login"
                ? "כניסה"
                : mode === "signup"
                  ? "הרשמה"
                  : "שליחת קישור"}
          </button>
          {mode === "login" && (
            <button type="button" className="text-link" onClick={() => change("forgot")}>
              שכחתי סיסמה
            </button>
          )}
          {mode === "forgot" && (
            <button type="button" className="text-link" onClick={() => change("login")}>
              חזרה לכניסה
            </button>
          )}
          <p className="field-hint">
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
    </div>
  );
}
