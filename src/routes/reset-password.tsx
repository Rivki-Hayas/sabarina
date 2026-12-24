import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Field } from "@/components/clinic";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/clinic-config";

export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("בחירת סיסמה חדשה | סברינה", "בחירת סיסמה חדשה לחשבון הלקוחה בסברינה."),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (password.length < 8) {
      setError("הסיסמה צריכה לפחות 8 תווים");
      return;
    }
    setPending(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setPending(false);
    if (err) {
      setError(
        err.message.toLowerCase().includes("session")
          ? "הקישור אינו בתוקף. בקשי קישור חדש ממסך הכניסה."
          : "לא הצלחנו לשמור את הסיסמה. בחרי סיסמה אחרת או בקשי קישור חדש.",
      );
      return;
    }
    void navigate({ to: "/account" });
  }
  return (
    <div className="page-wrap narrow">
      <div className="section-heading">
        <h1>בחירת סיסמה חדשה</h1>
      </div>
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
        <button className="primary wide" type="submit" disabled={pending}>
          {pending ? "שומרת…" : "שמירת הסיסמה"}
        </button>
      </form>
    </div>
  );
}
