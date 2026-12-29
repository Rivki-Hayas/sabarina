import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Field, Loading, StateCard } from "@/components/clinic";
import { Switch } from "@/components/ui/switch";
import {
  approveAccess,
  getAccessAdmin,
  removeAccess,
  setDevMode,
  type AccessRow,
} from "@/lib/site-access.functions";

export const Route = createFileRoute("/_authenticated/admin/access")({
  staticData: { sitemap: false }, component: Access });

function Access() {
  const qc = useQueryClient();
  const router = useRouter();
  const read = useServerFn(getAccessAdmin);
  const toggle = useServerFn(setDevMode);
  const approve = useServerFn(approveAccess);
  const remove = useServerFn(removeAccess);
  const q = useQuery({ queryKey: ["admin", "access"], queryFn: () => read() });
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    try {
      toast.success(await action());
    } catch {
      toast.error("הפעולה לא הצליחה. נסי שוב.");
    }
    await qc.invalidateQueries({ queryKey: ["admin", "access"] });
    setBusy(false);
  }
  const allow = (address: string) =>
    run(async () => {
      const res = await approve({ data: { email: address } });
      if (!res.emailed) toast.error("הכתובת אושרה, אבל המייל עם הקישור לא נשלח");
      return res.emailed ? "אושר, וקישור כניסה נשלח במייל" : "הכתובת אושרה";
    });

  function add(e: FormEvent) {
    e.preventDefault();
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError("כתבי כתובת אימייל תקינה");
      return;
    }
    setError(undefined);
    setEmail("");
    void allow(address);
  }

  const list = (rows: AccessRow[], pending: boolean) => (
    <ul className="manage-list">
      {rows.map((r) => (
        <li key={r.email}>
          <div className="manage-main">
            <b>{r.name || <bdi dir="ltr">{r.email}</bdi>}</b>
            {r.name && (
              <span>
                <bdi dir="ltr">{r.email}</bdi>
              </span>
            )}
          </div>
          <div className="manage-actions">
            <button
              className={pending ? "primary" : "secondary"}
              disabled={busy}
              onClick={() => void allow(r.email)}
            >
              {pending ? "אישור" : "שליחת קישור שוב"}
            </button>
            <button
              className="text-link danger"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await remove({ data: { email: r.email } });
                  return pending ? "הבקשה נמחקה" : "הגישה הוסרה";
                })
              }
            >
              {pending ? "דחייה" : "הסרה"}
            </button>
          </div>
        </li>
      ))}
    </ul>
  );

  const pending = q.data?.rows.filter((r) => r.status === "pending") ?? [];
  const approved = q.data?.rows.filter((r) => r.status === "approved") ?? [];
  return (
    <div className="admin-page">
      <div className="admin-head">
        <h1>מצב פיתוח</h1>
      </div>
      {q.isPending ? (
        <Loading rows={3} />
      ) : q.isError ? (
        <StateCard
          icon={<WifiOff size={26} />}
          title="לא הצלחנו לטעון את ההגדרות"
          action={
            <button className="primary" onClick={() => void q.refetch()}>
              לנסות שוב
            </button>
          }
        />
      ) : !q.data.ready ? (
        <StateCard title="נשאר צעד אחד להפעלה">
          צריך להוסיף את שתי הטבלאות בלובאבל, לפי הקובץ docs/lovable-dev-mode.md. עד אז האתר פתוח
          לכולם.
        </StateCard>
      ) : (
        <>
          <div className="form-card compact">
            <label className="switch-label">
              <span dir="ltr">
                <Switch
                  checked={q.data.on}
                  disabled={busy}
                  onCheckedChange={(on) =>
                    void run(async () => {
                      await toggle({ data: { on } });
                      await router.invalidate();
                      return on ? "מצב פיתוח הופעל" : "מצב פיתוח כובה, האתר פתוח לכולם";
                    })
                  }
                />
              </span>
              {q.data.on ? "מצב פיתוח פועל" : "מצב פיתוח כבוי"}
            </label>
            <p className="field-hint">
              כשהוא פועל, רק מנהלות וכתובות מאושרות רואות את האתר. כל השאר רואים מסך "האתר בפיתוח".
              בקשות גישה נשלחות אל <bdi dir="ltr">{q.data.notifyEmail}</bdi>.
            </p>
          </div>
          <form className="form-card compact" onSubmit={add} noValidate>
            <Field
              id="ac-email"
              label="אישור כתובת חדשה"
              type="email"
              inputMode="email"
              dir="ltr"
              value={email}
              onChange={setEmail}
              error={error}
              maxLength={254}
            />
            <button className="primary" type="submit" disabled={busy}>
              אישור ושליחת קישור
            </button>
          </form>
          <section className="admin-section">
            <h2>בקשות שמחכות</h2>
            {pending.length ? list(pending, true) : <p className="admin-note">אין בקשות חדשות.</p>}
          </section>
          <section className="admin-section">
            <h2>כתובות מאושרות</h2>
            {approved.length ? (
              list(approved, false)
            ) : (
              <p className="admin-note">עדיין לא אושרו כתובות.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
