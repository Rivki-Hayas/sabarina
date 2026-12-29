import { useServerFn } from "@tanstack/react-start";
import { resyncReminders } from "@/lib/reminders.functions";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Field, Loading, StateCard } from "@/components/clinic";
import { supabase } from "@/integrations/supabase/client";
import { dbMessage } from "@/lib/admin";

export const Route = createFileRoute("/_authenticated/admin/details")({
  staticData: { sitemap: false },
  component: Details,
});
type Form = { address: string; email: string; owner_name: string; accessibility_contact: string };

function Details() {
  const qc = useQueryClient();
  const router = useRouter();
  const q = useQuery({
    queryKey: ["admin", "clinic-details"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clinic_details")
        .select("address,email,owner_name,accessibility_contact")
        .maybeSingle();
      if (error) throw error;
      return (data ?? {
        address: "",
        email: "",
        owner_name: "",
        accessibility_contact: "",
      }) as Form;
    },
  });
  const [f, setF] = useState<Form | null>(null);
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  const resync = useServerFn(resyncReminders);
  useEffect(() => {
    if (q.data) setF(q.data);
  }, [q.data]);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!f || pending) return;
    const row = {
      address: f.address.trim(),
      email: f.email.trim().toLowerCase(),
      owner_name: f.owner_name.trim(),
      accessibility_contact: f.accessibility_contact.trim(),
    };
    if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) {
      setError("כתבי כתובת אימייל תקינה, או השאירי ריק");
      return;
    }
    setError(undefined);
    setPending(true);
    const { error: err } = await supabase
      .from("clinic_details")
      .update({ ...row, updated_at: new Date().toISOString() })
      .eq("id", true);
    setPending(false);
    if (err) {
      toast.error(dbMessage(err));
      return;
    }
    toast.success("פרטי הקליניקה נשמרו");
    // Reminders already held carry the address; if this fails, the daily job does it.
    void resync()
      .then(() => qc.invalidateQueries({ queryKey: ["admin", "reminders"] }))
      .catch(() => undefined);
    void qc.invalidateQueries({ queryKey: ["admin", "clinic-details"] });
    void router.invalidate(); // the site reads the details again
  }
  const set = (k: keyof Form) => (v: string) => setF((p) => (p ? { ...p, [k]: v } : p));
  return (
    <div className="admin-page">
      <div className="admin-head">
        <h1>פרטי הקליניקה</h1>
      </div>
      <p className="admin-note">
        הפרטים מוצגים באתר: בתחתית העמודים, באישור התור, בתזכורת במייל ובעמודי הפרטיות והנגישות. שדה
        ריק פשוט לא מוצג.
      </p>
      {q.isPending || (!f && !q.isError) ? (
        <Loading rows={4} />
      ) : q.isError || !f ? (
        <StateCard
          icon={<WifiOff size={26} />}
          title="לא הצלחנו לטעון את הפרטים"
          action={
            <button className="primary" onClick={() => void q.refetch()}>
              לנסות שוב
            </button>
          }
        />
      ) : (
        <form className="form-card" onSubmit={save} noValidate>
          <Field
            id="cd-address"
            label="כתובת הקליניקה"
            value={f.address}
            onChange={set("address")}
            maxLength={200}
            autoComplete="street-address"
            hint="מופיעה באתר, באישור התור ובכפתור הניווט"
          />
          <Field
            id="cd-email"
            label="מייל לפניות"
            type="email"
            inputMode="email"
            dir="ltr"
            value={f.email}
            onChange={set("email")}
            error={error}
            maxLength={254}
            hint="כתובת שתוצג ללקוחות. כשהיא מולאה, כפתורי יצירת הקשר פותחים מייל במקום חיוג"
          />
          <Field
            id="cd-owner"
            label="שם בעלת מאגר המידע"
            value={f.owner_name}
            onChange={set("owner_name")}
            maxLength={100}
            hint="מופיע במדיניות הפרטיות"
          />
          <Field
            id="cd-access"
            label="אשת הקשר לנגישות"
            value={f.accessibility_contact}
            onChange={set("accessibility_contact")}
            maxLength={100}
            hint="מופיעה בהצהרת הנגישות"
          />
          <div className="row-actions">
            <button className="primary" type="submit" disabled={pending}>
              {pending ? "שומרת…" : "שמירה"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
