import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useState, type FormEvent } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Loading, StateCard } from "@/components/clinic";
import { Modal } from "@/components/modal";
import { supabase } from "@/integrations/supabase/client";
import { dbMessage } from "@/lib/admin";
import { laserAreas } from "@/lib/clinic-config";
import { isMissingTable, type ServiceArea } from "@/lib/laser";

/** service_areas is not in the generated types until Lovable has created it. */
const table = () => (supabase as unknown as SupabaseClient).from("service_areas");

async function fetchAreas(serviceId: string): Promise<ServiceArea[] | null> {
  const { data, error } = await table()
    .select("id,service_id,group_name,name,minutes,covers_group,sort_order")
    .eq("service_id", serviceId)
    .order("sort_order")
    .order("name");
  if (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
  return data as ServiceArea[];
}

/** The time of every area of a laser treatment, edited by the manager. */
export function AreasDialog({
  service,
  onClose,
}: {
  service: { id: string; name: string; duration_minutes: number };
  onClose: () => void;
}) {
  const q = useQuery({
    queryKey: ["admin", "areas", service.id],
    queryFn: () => fetchAreas(service.id),
    refetchOnWindowFocus: false,
  });
  return (
    <Modal
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title="אזורים ומשך"
      description={service.name}
      footer={
        q.data ? (
          <div className="modal-actions">
            <button className="primary" type="submit" form="areas-form">
              שמירה
            </button>
            <button className="secondary" type="button" onClick={onClose}>
              ביטול
            </button>
          </div>
        ) : undefined
      }
    >
      {q.isPending ? (
        <Loading rows={4} />
      ) : q.isError ? (
        <StateCard
          title="לא הצלחנו לטעון את האזורים"
          action={
            <button className="primary" onClick={() => void q.refetch()}>
              לנסות שוב
            </button>
          }
        />
      ) : q.data === null ? (
        <div className="areas-setup">
          <p>כדי להגדיר זמן לכל אזור צריך קודם לעדכן את מסד הנתונים, פעם אחת.</p>
          <p>
            ב-Lovable כתבו בצ'אט: <strong>בצע את מה שכתוב בקובץ docs/lovable-laser-areas.md</strong>
          </p>
        </div>
      ) : (
        <AreasForm service={service} saved={q.data} onClose={onClose} />
      )}
    </Modal>
  );
}

type Row = {
  key: string;
  id?: string;
  group_name: string;
  name: string;
  minutes: string;
  covers_group: boolean;
};

function AreasForm({
  service,
  saved,
  onClose,
}: {
  service: { id: string; duration_minutes: number };
  saved: ServiceArea[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [rows, setRows] = useState<Row[]>(() =>
    saved.map((a) => ({
      key: a.id,
      id: a.id,
      group_name: a.group_name,
      name: a.name,
      minutes: a.minutes ? String(a.minutes) : "",
      covers_group: a.covers_group,
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const groups = [...new Set([...laserAreas.map((g) => g.name), ...rows.map((r) => r.group_name)])];
  const change = (key: string, patch: Partial<Row>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const names = rows.map((r) => r.name.trim());
    if (names.some((n) => !n)) return setError("לכל אזור צריך שם");
    if (new Set(names).size !== names.length) return setError("יש שני אזורים עם אותו שם");
    const bad = rows.find(
      (r) => r.minutes.trim() && !/^([1-9]\d?|[1-3]\d\d|4[0-7]\d|480)$/.test(r.minutes.trim()),
    );
    if (bad) return setError(`הזמן של "${bad.name}" צריך להיות בין 1 ל-480 דקות`);
    setError(null);
    setPending(true);
    const record = (r: Row) => ({
      service_id: service.id,
      group_name: r.group_name,
      name: r.name.trim(),
      minutes: r.minutes.trim() ? Number(r.minutes) : null,
      covers_group: r.covers_group,
      sort_order: groups.indexOf(r.group_name) * 1000 + rows.indexOf(r),
    });
    const removed = saved.filter((a) => !rows.some((r) => r.id === a.id)).map((a) => a.id);
    const kept = rows.filter((r) => r.id).map((r) => ({ id: r.id, ...record(r) }));
    const added = rows.filter((r) => !r.id).map(record);
    // Removals first, so a freed name can be given to another area.
    let res = removed.length ? await table().delete().in("id", removed) : null;
    if (!res?.error && kept.length) res = await table().upsert(kept);
    if (!res?.error && added.length) res = await table().insert(added);
    setPending(false);
    void qc.invalidateQueries({ queryKey: ["admin", "areas", service.id] });
    void qc.invalidateQueries({ queryKey: ["areas"] });
    if (res?.error) return setError(dbMessage(res.error));
    toast.success("האזורים נשמרו");
    onClose();
  }

  return (
    <form id="areas-form" onSubmit={submit} noValidate aria-busy={pending}>
      <p className="areas-note">
        תור לכמה אזורים אורך את סכום הדקות שלהם. אזור בלי זמן: התור יהיה לפחות{" "}
        {service.duration_minutes} דקות.
      </p>
      {groups.map((group) => (
        <fieldset key={group} className="area-edit-group">
          <legend>{group}</legend>
          {rows
            .filter((r) => r.group_name === group)
            .map((r) => (
              <div key={r.key} className="area-edit-row">
                <input
                  className="field-input"
                  aria-label="שם האזור"
                  value={r.name}
                  maxLength={60}
                  onChange={(e) => change(r.key, { name: e.target.value })}
                />
                <input
                  className="field-input"
                  aria-label={`דקות ל${r.name || "אזור"}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={480}
                  step={5}
                  placeholder="דקות"
                  value={r.minutes}
                  onChange={(e) => change(r.key, { minutes: e.target.value })}
                />
                <button
                  type="button"
                  className="icon-btn danger"
                  aria-label={`מחיקת ${r.name || "אזור"}`}
                  onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            ))}
          <button
            type="button"
            className="text-link"
            onClick={() =>
              setRows((all) => [
                ...all,
                {
                  key: crypto.randomUUID(),
                  group_name: group,
                  name: "",
                  minutes: "",
                  covers_group: false,
                },
              ])
            }
          >
            <Plus size={16} />
            הוספת אזור
          </button>
        </fieldset>
      ))}
      {error && (
        <p role="alert" className="notice-error">
          {error}
        </p>
      )}
    </form>
  );
}
