import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field } from "@/components/clinic";
import { Modal } from "@/components/modal";
import { supabase } from "@/integrations/supabase/client";
import { dbMessage, fetchAppts, isoAt, type AdminAppt, type Block } from "@/lib/admin";
import { addDays, fmtDate, fmtMin, fmtTime, ilParts } from "@/lib/time";

export function AffectedList({ items, title }: { items: AdminAppt[]; title: string }) {
  if (!items.length) return null;
  return (
    <div className="affected" role="alert">
      <strong>{title}</strong>
      <ul>
        {items.map((a) => (
          <li key={a.id}>
            {a.customer_name} · <bdi>{a.customer_phone}</bdi> · {a.services?.name ?? "טיפול"} ·{" "}
            {fmtDate(a.start_time)} <bdi>{fmtTime(a.start_time)}</bdi>
          </li>
        ))}
      </ul>
      <p>התורים לא יבוטלו אוטומטית. אפשר להזיז או לבטל אותם בלוח התורים.</p>
    </div>
  );
}

export type BlockDraft = {
  id?: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  allDay: boolean;
  reason: string;
};
export function blockDraft(b: Block): BlockDraft {
  const s = ilParts(b.start_datetime),
    e = ilParts(b.end_datetime);
  const allDay = s.minutes === 0 && e.minutes === 0;
  return {
    id: b.id,
    startDate: s.date,
    startTime: fmtMin(s.minutes),
    endDate: allDay ? addDays(e.date, -1) : e.date,
    endTime: fmtMin(e.minutes),
    allDay,
    reason: b.reason ?? "",
  };
}

/** Create or edit a blocked time. Overlapping appointments are listed before anything is saved. */
export function BlockDialog({ initial, onClose }: { initial: BlockDraft; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [affected, setAffected] = useState<AdminAppt[] | null>(null);
  const [pending, setPending] = useState(false);
  const set = <K extends keyof BlockDraft>(k: K, v: BlockDraft[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    setAffected(null);
  };
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!f.startDate || !f.endDate || (!f.allDay && (!f.startTime || !f.endTime))) {
      setError("מלאי תאריך ושעה להתחלה ולסיום");
      return;
    }
    const start = f.allDay ? isoAt(f.startDate, "00:00") : isoAt(f.startDate, f.startTime);
    const end = f.allDay ? isoAt(addDays(f.endDate, 1), "00:00") : isoAt(f.endDate, f.endTime);
    if (end <= start) {
      setError("הסיום צריך להיות אחרי ההתחלה");
      return;
    }
    setError(null);
    setPending(true);
    try {
      if (!affected) {
        const hit = (await fetchAppts(start, end)).filter((a) => a.status === "confirmed");
        if (hit.length) {
          setAffected(hit);
          setPending(false);
          return;
        }
      }
      const row = { start_datetime: start, end_datetime: end, reason: f.reason.trim() || null };
      const res = f.id
        ? await supabase.from("blocked_times").update(row).eq("id", f.id)
        : await supabase.from("blocked_times").insert(row);
      if (res.error) throw res.error;
      toast.success("החסימה נשמרה");
      // A customer may have booked in the moment between the check above and the save.
      const seen = new Set((affected ?? []).map((a) => a.id));
      const late = await fetchAppts(start, end).then(
        (rows) => rows.filter((a) => a.status === "confirmed" && !seen.has(a.id)),
        () => [],
      );
      for (const a of late)
        toast.warning(
          `שימי לב: ${a.customer_name} קבעה תור ל-${fmtDate(a.start_time)} בשעה ${fmtTime(a.start_time)}, בתוך הזמן שחסמת.`,
          { duration: Infinity, closeButton: true },
        );
      void qc.invalidateQueries({ queryKey: ["admin"] });
      onClose();
    } catch (err) {
      setError(dbMessage(err as { code?: string; message: string }));
    }
    setPending(false);
  }
  async function remove() {
    if (!f.id || pending) return;
    setPending(true);
    const { error: err } = await supabase.from("blocked_times").delete().eq("id", f.id);
    setPending(false);
    if (err) {
      setError(dbMessage(err));
      return;
    }
    toast.success("החסימה נמחקה");
    void qc.invalidateQueries({ queryKey: ["admin"] });
    onClose();
  }
  return (
    <Modal
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={f.id ? "עריכת חסימה" : "חסימת זמן"}
      description="בזמן חסום אי אפשר לקבוע תורים באתר."
      footer={
        <div className="modal-actions">
          <button className="primary" type="submit" form="block-form" disabled={pending}>
            {pending ? "רגע…" : affected ? "שמירה בכל זאת" : "שמירה"}
          </button>
          {f.id && (
            <button
              className="text-link danger"
              type="button"
              disabled={pending}
              onClick={() => void remove()}
            >
              מחיקת החסימה
            </button>
          )}
          <button className="secondary" type="button" onClick={onClose}>
            ביטול
          </button>
        </div>
      }
    >
      <form id="block-form" onSubmit={submit} noValidate>
        <label className="check">
          <input
            type="checkbox"
            checked={f.allDay}
            onChange={(e) => set("allDay", e.target.checked)}
          />
          ימים שלמים (יום חופש או חופשה)
        </label>
        <div className="grid-2">
          <Field
            id="bl-sd"
            label="מתאריך"
            type="date"
            value={f.startDate}
            onChange={(v) => set("startDate", v)}
            required
          />
          {!f.allDay && (
            <Field
              id="bl-st"
              label="משעה"
              type="time"
              step={900}
              value={f.startTime}
              onChange={(v) => set("startTime", v)}
              required
            />
          )}
        </div>
        <div className="grid-2">
          <Field
            id="bl-ed"
            label="עד תאריך"
            type="date"
            value={f.endDate}
            onChange={(v) => set("endDate", v)}
            required
          />
          {!f.allDay && (
            <Field
              id="bl-et"
              label="עד שעה"
              type="time"
              step={900}
              value={f.endTime}
              onChange={(v) => set("endTime", v)}
              required
            />
          )}
        </div>
        <Field
          id="bl-r"
          label="סיבה (לא חובה, לא מוצגת ללקוחות)"
          value={f.reason}
          onChange={(v) => set("reason", v)}
          maxLength={200}
        />
        {error && (
          <p role="alert" className="notice-error">
            {error}
          </p>
        )}
        <AffectedList items={affected ?? []} title="החסימה חופפת לתורים קיימים:" />
      </form>
    </Modal>
  );
}
