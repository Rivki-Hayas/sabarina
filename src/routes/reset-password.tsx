import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, Loading } from "@/components/clinic";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { authError } from "@/lib/auth-errors";
import { pageHead } from "@/lib/clinic-config";
import { readRecoveryHash, RESET_SENT } from "@/lib/recovery-link";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: false },
  head: () => pageHead("בחירת סיסמה חדשה | סברינה", "בחירת סיסמה חדשה לחשבון הלקוחה בסברינה."),
  component: ResetPassword,
});

type View = "checking" | "form" | "invalid";

function ResetPassword() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [view, setView] = useState<View>("checking");
  // The one-time token from the email link, until it is spent.
  const token = useRef<string | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    // Read before the auth client starts: it clears the address once it has handled it.
    const link = readRecoveryHash(window.location.hash);
    if (link.kind === "token") {
      token.current = link.token;
      setView("form");
    } else if (link.kind === "error") setView("invalid");
    else
      void supabase.auth
        .getSession()
        .then(({ data }) => setView(data.session ? "form" : "invalid"));
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (password.length < 8) {
      setError("הסיסמה צריכה לפחות 8 תווים");
      return;
    }
    setError(undefined);
    setPending(true);
    if (token.current) {
      const { error: err } = await supabase.auth.verifyOtp({
        type: "recovery",
        token_hash: token.current,
      });
      if (err) {
        setPending(false);
        if (err.name === "AuthRetryableFetchError") setError(authError(err.message));
        else setView("invalid");
        return;
      }
      token.current = null;
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    const { error: err } = await supabase.auth.updateUser({ password });
    setPending(false);
    if (err) {
      if (err.name === "AuthSessionMissingError") setView("invalid");
      else setError(authError(err.message));
      return;
    }
    toast.success("הסיסמה החדשה נשמרה");
    void navigate({ to: "/account", replace: true });
  }

  return (
    <div className="page-wrap narrow">
      <div className="section-heading">
        <span className="eyebrow">החשבון שלי</span>
        <h1>{view === "invalid" ? "הקישור אינו בתוקף" : "בחירת סיסמה חדשה"}</h1>
        {view === "invalid" && (
          <p>כל קישור איפוס תקף לזמן קצר ולשימוש אחד. כתבי את האימייל שלך ונשלח קישור חדש.</p>
        )}
        {view === "form" && !token.current && user?.email && (
          <p>
            לחשבון <bdi dir="ltr">{user.email}</bdi>
          </p>
        )}
      </div>
      {view === "checking" ? (
        <Loading />
      ) : view === "invalid" ? (
        <NewLink />
      ) : (
        <form className="form-card" onSubmit={submit} noValidate>
          <Field
            id="r-pass"
            label="סיסמה חדשה"
            value={password}
            onChange={setPassword}
            error={error}
            type="password"
            autoComplete="new-password"
            dir="ltr"
            required
            hint="לפחות 8 תווים"
          />
          <button className="primary wide" type="submit" disabled={pending} aria-busy={pending}>
            {pending ? "שומרת…" : "שמירת הסיסמה"}
          </button>
        </form>
      )}
    </div>
  );
}

function NewLink() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("כתבי כתובת אימייל תקינה");
      return;
    }
    setError(undefined);
    setPending(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setPending(false);
    if (err) setError(authError(err.message));
    else setSent(true);
  }

  if (sent)
    return (
      <div className="form-card" role="status">
        <p>{RESET_SENT}</p>
        <Link to="/auth" className="text-link">
          חזרה לכניסה
        </Link>
      </div>
    );
  return (
    <form className="form-card" onSubmit={submit} noValidate>
      <Field
        id="r-email"
        label="אימייל"
        value={email}
        onChange={setEmail}
        error={error}
        type="email"
        inputMode="email"
        autoComplete="email"
        dir="ltr"
        required
      />
      <button className="primary wide" type="submit" disabled={pending} aria-busy={pending}>
        {pending ? "רגע…" : "שליחת קישור חדש"}
      </button>
      <Link to="/auth" className="text-link">
        חזרה לכניסה
      </Link>
    </form>
  );
}
