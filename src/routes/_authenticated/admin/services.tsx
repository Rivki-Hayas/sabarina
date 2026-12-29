import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Leaf, Pencil, Plus, Timer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field, Loading, StateCard, TreatmentModal } from "@/components/clinic";
import { AffectedList } from "@/components/admin-shared";
import { AreasDialog } from "@/components/admin-areas";
import { Modal } from "@/components/modal";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import {
  dbMessage,
  fetchAppts,
  fetchServices,
  type AdminAppt,
  type AdminService,
} from "@/lib/admin";
import { isLaser } from "@/lib/clinic-config";
import { fmtPrice } from "@/lib/time";

export const Route = createFileRoute("/_authenticated/admin/services")({
  staticData: { sitemap: false }, component: Services });
type Draft = {
  id?: string;
  name: string;
  duration: string;
  price: string;
  description: string;
  suitable_for: string;
  preparation: string;
  aftercare: string;
  important_info: string;
};
const empty: Draft = {
  name: "",
  duration: "30",
  price: "0",
  description: "",
  suitable_for: "",
  preparation: "",
  aftercare: "",
  important_info: "",
};
const toDraft = (s: AdminService): Draft => ({
  id: s.id,
  name: s.name,
  duration: String(s.duration_minutes),
  price: String(s.price),
  description: s.description ?? "",
  suitable_for: s.suitable_for ?? "",
  preparation: s.preparation ?? "",
  aftercare: s.aftercare ?? "",
  important_info: s.important_info ?? "",
});

function Services() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "services"], queryFn: fetchServices });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [remove, setRemove] = useState<AdminService | null>(null);
  const [areasFor, setAreasFor] = useState<AdminService | null>(null);
  const [hidden, setHidden] = useState<{ name: string; future: AdminAppt[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin", "services"] });
    void qc.invalidateQueries({ queryKey: ["services"] });
  };
  const list = q.data ?? [];

  async function toggle(s: AdminService, on: boolean) {
    const { error } = await supabase.from("services").update({ is_active: on }).eq("id", s.id);
    if (error) toast.error(dbMessage(error));
    else {
      toast.success(on ? "הטיפול מוצג באתר" : "הטיפול הוסתר מהאתר");
      refresh();
    }
  }
  async function move(i: number, dir: -1 | 1) {
    const next = [...list];
    const a = next[i],
      b = next[i + dir];
    if (!a || !b || busy) return;
    next[i] = b;
    next[i + dir] = a;
    setBusy(true);
    const results = await Promise.all(
      next.map((s, idx) =>
        s.sort_order === idx + 1
          ? null
          : supabase
              .from("services")
              .update({ sort_order: idx + 1 })
              .eq("id", s.id),
      ),
    );
    setBusy(false);
    const failed = results.find((r) => r?.error);
    if (failed?.error) toast.error(dbMessage(failed.error));
    refresh();
  }
  async function doRemove() {
    if (!remove || busy) return;
    setBusy(true);
    try {
      const { count, error } = await supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .eq("service_id", remove.id);
      if (error) throw error;
      if (!count) {
        const del = await supabase.from("services").delete().eq("id", remove.id);
        if (del.error) throw del.error;
        toast.success("הטיפול נמחק");
      } else {
        const hide = await supabase
          .from("services")
          .update({ is_active: false })
          .eq("id", remove.id);
        if (hide.error) throw hide.error;
        const future = (
          await fetchAppts(
            new Date().toISOString(),
            new Date(Date.now() + 400 * 86400000).toISOString(),
          )
        ).filter((a) => a.service_id === remove.id && a.status === "confirmed");
        setHidden({ name: remove.name, future });
      }
      setRemove(null);
      refresh();
    } catch (err) {
      toast.error(dbMessage(err as { code?: string; message: string }));
    }
    setBusy(false);
  }

  return (
    <div className="admin-page">
      <div className="admin-head">
        <h1>טיפולים</h1>
        <button className="primary" onClick={() => setDraft(empty)}>
          <Plus size={18} />
          הוספת טיפול
        </button>
      </div>
      <p className="admin-note">
        טיפול פעיל מופיע בדף הבית ובקביעת התור. שינוי משך או מחיר אינו משנה תורים שכבר נקבעו.
      </p>
      {q.isPending ? (
        <Loading rows={5} />
      ) : q.isError ? (
        <StateCard
          title="לא הצלחנו לטעון את הטיפולים"
          action={
            <button className="primary" onClick={() => void q.refetch()}>
              לנסות שוב
            </button>
          }
        />
      ) : !list.length ? (
        <StateCard
          icon={<Leaf size={26} />}
          title="עוד אין טיפולים"
          action={
            <button className="primary" onClick={() => setDraft(empty)}>
              הוספת טיפול
            </button>
          }
        />
      ) : (
        <ul className="manage-list">
          {list.map((s, i) => (
            <li key={s.id} className={s.is_active ? "" : "inactive"}>
              <div className="manage-main">
                <strong>{s.name}</strong>
                <span>
                  {s.duration_minutes} דקות · <bdi>{fmtPrice(s.price)}</bdi>
                  {s.is_active ? "" : " · מוסתר"}
                </span>
                {isLaser(s.name) && (
                  <button type="button" className="areas-open" onClick={() => setAreasFor(s)}>
                    <Timer size={15} />
                    אזורים ומשך
                  </button>
                )}
              </div>
              <div className="manage-actions">
                <label className="switch-label">
                  <span dir="ltr">
                    <Switch
                      checked={s.is_active}
                      onCheckedChange={(v) => void toggle(s, v)}
                      aria-label={`${s.name}: פעיל באתר`}
                    />
                  </span>
                  <span>פעיל</span>
                </label>
                <button
                  className="icon-btn"
                  disabled={i === 0 || busy}
                  onClick={() => void move(i, -1)}
                  aria-label={`העברת ${s.name} למעלה`}
                >
                  <ArrowUp size={19} />
                </button>
                <button
                  className="icon-btn"
                  disabled={i === list.length - 1 || busy}
                  onClick={() => void move(i, 1)}
                  aria-label={`העברת ${s.name} למטה`}
                >
                  <ArrowDown size={19} />
                </button>
                <button
                  className="icon-btn"
                  onClick={() => setDraft(toDraft(s))}
                  aria-label={`עריכת ${s.name}`}
                >
                  <Pencil size={19} />
                </button>
                <button
                  className="icon-btn danger"
                  onClick={() => setRemove(s)}
                  aria-label={`הסרת ${s.name}`}
                >
                  <Trash2 size={19} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {areasFor && <AreasDialog service={areasFor} onClose={() => setAreasFor(null)} />}
      {draft && (
        <ServiceForm
          initial={draft}
          nextOrder={list.length + 1}
          onClose={() => setDraft(null)}
          onSaved={refresh}
        />
      )}
      <Modal
        open={!!remove}
        onOpenChange={(o) => {
          if (!o) setRemove(null);
        }}
        title="להסיר את הטיפול?"
        description={remove?.name ?? ""}
        footer={
          <div className="modal-actions">
            <button className="primary danger-bg" disabled={busy} onClick={() => void doRemove()}>
              {busy ? "רגע…" : "הסרה"}
            </button>
            <button className="secondary" onClick={() => setRemove(null)}>
              ביטול
            </button>
          </div>
        }
      >
        <p>
          טיפול שאין לו תורים יימחק. טיפול שכבר נקבעו לו תורים יוסתר מהאתר, וההיסטוריה שלו תישמר.
        </p>
      </Modal>
      <Modal
        open={!!hidden}
        onOpenChange={(o) => {
          if (!o) setHidden(null);
        }}
        title="הטיפול הוסתר"
        description={hidden?.name ?? ""}
        footer={
          <div className="modal-actions">
            <button className="primary" onClick={() => setHidden(null)}>
              הבנתי
            </button>
          </div>
        }
      >
        <p>לטיפול יש תורים, ולכן הוא הוסתר ולא נמחק. אפשר להחזיר אותו בכל עת במתג "פעיל".</p>
        <AffectedList items={hidden?.future ?? []} title="תורים עתידיים לטיפול הזה:" />
      </Modal>
    </div>
  );
}

function ServiceForm({
  initial,
  nextOrder,
  onClose,
  onSaved,
}: {
  initial: Draft;
  nextOrder: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState<{
    name?: string;
    duration?: string;
    price?: string;
    form?: string;
  }>({});
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(initial);
  const set = (k: keyof Draft) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const tryClose = () => {
    if (!dirty || window.confirm("יש שינויים שלא נשמרו. לצאת בלי לשמור?")) onClose();
  };
  const duration = Number(f.duration),
    price = Number(f.price);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const next: typeof errors = {};
    if (!f.name.trim()) next.name = "שם הטיפול הוא שדה חובה";
    if (!Number.isInteger(duration) || duration <= 0)
      next.duration = "המשך צריך להיות מספר דקות גדול מ-0";
    if (f.price.trim() === "" || !Number.isFinite(price) || price < 0)
      next.price = "המחיר צריך להיות 0 ומעלה";
    setErrors(next);
    if (Object.keys(next).length) return;
    setPending(true);
    const n = (v: string) => v.trim() || null;
    const row = {
      name: f.name.trim(),
      duration_minutes: duration,
      price,
      description: n(f.description),
      suitable_for: n(f.suitable_for),
      preparation: n(f.preparation),
      aftercare: n(f.aftercare),
      important_info: n(f.important_info),
    };
    const res = f.id
      ? await supabase.from("services").update(row).eq("id", f.id)
      : await supabase.from("services").insert({ ...row, is_active: false, sort_order: nextOrder });
    setPending(false);
    if (res.error) {
      setErrors({ form: dbMessage(res.error) });
      return;
    }
    toast.success(f.id ? "הטיפול נשמר" : "הטיפול נשמר. הפעילי אותו במתג כדי שיופיע באתר.");
    onSaved();
    onClose();
  }
  const area = (k: keyof Draft, label: string) => (
    <Field
      id={`sv-${k}`}
      label={label}
      value={f[k] ?? ""}
      onChange={set(k)}
      textarea
      rows={3}
      maxLength={2000}
    />
  );
  return (
    <>
      <Modal
        open
        onOpenChange={(o) => {
          if (!o) tryClose();
        }}
        title={f.id ? "עריכת טיפול" : "הוספת טיפול"}
        description="שדה ריק אינו מוצג ללקוחות."
        footer={
          <div className="modal-actions">
            <button className="primary" type="submit" form="service-form" disabled={pending}>
              {pending ? "שומרת…" : "שמירה"}
            </button>
            <button className="secondary" type="button" onClick={() => setPreview(true)}>
              תצוגה מקדימה
            </button>
            <button className="text-link" type="button" onClick={tryClose}>
              ביטול
            </button>
          </div>
        }
      >
        <form id="service-form" onSubmit={submit} noValidate>
          <Field
            id="sv-name"
            label="שם הטיפול"
            value={f.name}
            onChange={set("name")}
            error={errors.name}
            required
            maxLength={100}
          />
          <div className="grid-2">
            <Field
              id="sv-dur"
              label="משך בדקות"
              type="number"
              inputMode="numeric"
              min={1}
              step={5}
              value={f.duration}
              onChange={set("duration")}
              error={errors.duration}
              required
            />
            <Field
              id="sv-price"
              label="מחיר (₪)"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={f.price}
              onChange={set("price")}
              error={errors.price}
              required
            />
          </div>
          {area("description", "תיאור")}
          {area("suitable_for", "למי זה מתאים")}
          {area("preparation", "איך מתכוננים")}
          {area("aftercare", "אחרי הטיפול")}
          {area("important_info", "חשוב לדעת")}
          {errors.form && (
            <p role="alert" className="notice-error">
              {errors.form}
            </p>
          )}
        </form>
      </Modal>
      <TreatmentModal
        preview
        open={preview}
        onClose={() => setPreview(false)}
        service={
          preview
            ? {
                id: f.id ?? "preview",
                name: f.name || "שם הטיפול",
                description: f.description,
                duration_minutes: Number.isFinite(duration) ? duration : null,
                price: Number.isFinite(price) ? price : null,
                is_active: true,
                suitable_for: f.suitable_for,
                preparation: f.preparation,
                aftercare: f.aftercare,
                important_info: f.important_info,
                sort_order: 0,
              }
            : null
        }
      />
    </>
  );
}
