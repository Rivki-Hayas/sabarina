import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Loading, StateCard } from "@/components/clinic";
import { AffectedList } from "@/components/admin-shared";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { dbMessage, fetchClosedDays, fetchFutureAppts } from "@/lib/admin";
import { closedCalendar, onClosedDates } from "@/lib/closed-days";
import { fmtDay, ilParts, motzashNote, motzashProblem, showReason, todayIl } from "@/lib/time";

const closedQuery = { queryKey: ["admin", "closed-days"], queryFn: fetchClosedDays } as const;
const futureQuery = { queryKey: ["admin", "appts", "future"], queryFn: fetchFutureAppts } as const;

/** Existing appointments on a Shabbat or festival: shown to the manager, never cancelled for her. */
export function ClosedDayAlerts() {
  const closedQ = useQuery(closedQuery),
    apptQ = useQuery(futureQuery);
  if (!closedQ.data || !apptQ.data) return null;
  const rows = closedQ.data;
  const early = apptQ.data.filter(
    (a) => a.status === "confirmed" && motzashProblem(a.start_time, rows),
  );
  return (
    <>
      <AffectedList
        items={onClosedDates(apptQ.data, rows)}
        title="תורים שנקבעו בתאריך סגור (מוצ״ש או חג):"
      />
      <AffectedList
        items={early}
        title="תורים במוצ״ש לפני השעה המותרת, או בליל חג. הם לא בוטלו, כדאי לתאם מחדש:"
      />
    </>
  );
}

/** The coming year's closed dates, each with a switch to open or close it. The database enforces the result. */
export function ClosedDaysSection() {
  const qc = useQueryClient();
  const closedQ = useQuery(closedQuery),
    apptQ = useQuery(futureQuery);
  const [shabbat, setShabbat] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  async function toggle(date: string, closed: boolean) {
    if (busy) return;
    setBusy(date);
    const { error } = await supabase.rpc("set_date_closed", { p_date: date, p_closed: closed });
    setBusy(null);
    if (error) {
      toast.error(dbMessage(error));
      return;
    }
    toast.success(closed ? `${fmtDay(date)} סגור לתורים` : `${fmtDay(date)} נפתח לתורים`);
    void qc.invalidateQueries({ queryKey: ["admin"] });
    void qc.invalidateQueries({ queryKey: ["hours"] });
  }
  const all = closedQ.data ? closedCalendar(todayIl(), 366, closedQ.data) : [];
  const list = all.filter((d) => shabbat || d.kind !== "shabbat" || !d.closed);
  const counts = new Map<string, number>();
  for (const a of apptQ.data ?? []) {
    const d = ilParts(a.start_time).date;
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  return (
    <section className="admin-section" aria-labelledby="closed-days-title">
      <div className="admin-head">
        <h2 id="closed-days-title">מוצ״ש וחגים</h2>
        <div className="seg" role="group" aria-label="תצוגה">
          <button aria-pressed={!shabbat} onClick={() => setShabbat(false)}>
            חגים
          </button>
          <button aria-pressed={shabbat} onClick={() => setShabbat(true)}>
            כולל מוצ״ש
          </button>
        </div>
      </div>
      <p className="admin-note">
        בתאריך סגור אי אפשר לקבוע תור באתר, גם אם יש בו שעות פעילות. תאריך שנפתח פועל לפי השעות
        השבועיות או לפי שעות מיוחדות. הרשימה לשנה הקרובה, לפי לוח החגים של ארץ ישראל.
      </p>
      <ClosedDayAlerts />
      {closedQ.isPending ? (
        <Loading rows={4} />
      ) : closedQ.isError ? (
        <StateCard
          title="לא הצלחנו לטעון את התאריכים הסגורים"
          action={
            <button className="primary" onClick={() => void closedQ.refetch()}>
              לנסות שוב
            </button>
          }
        />
      ) : (
        <ul className="manage-list closed-list">
          {list.map((d) => {
            const n = d.closed ? (counts.get(d.date) ?? 0) : 0;
            return (
              <li key={d.date} className={d.closed ? "" : "inactive"}>
                <div className="manage-main">
                  <strong>{fmtDay(d.date)}</strong>
                  <span>
                    {showReason(d.reason)}
                    {motzashNote(d.date, closedQ.data ?? []) &&
                      ` · ${motzashNote(d.date, closedQ.data ?? [])}`}
                    {n ? ` · ${n === 1 ? "תור אחד קיים" : `${n} תורים קיימים`}` : ""}
                  </span>
                </div>
                <label className="switch-label">
                  <span dir="ltr">
                    <Switch
                      checked={!d.closed}
                      disabled={busy === d.date}
                      onCheckedChange={(open) => void toggle(d.date, !open)}
                      aria-label={`${fmtDay(d.date)}, ${showReason(d.reason)}: פתוח לתורים`}
                    />
                  </span>
                  <span>{d.closed ? "סגור" : "פתוח"}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
