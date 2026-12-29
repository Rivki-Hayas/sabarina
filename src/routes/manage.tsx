import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { CalendarPlus, Phone } from "lucide-react";
import { Loading, StateCard } from "@/components/clinic";
import { useClinic } from "@/hooks/use-clinic";
import { cancelManagedAppointment, getManagedAppointment } from "@/lib/manage.functions";
import { pageHead } from "@/lib/clinic-config";
import { downloadIcs, fmtDate, fmtTime } from "@/lib/time";

export const Route = createFileRoute("/manage")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { id?: string; k?: string } => ({
    ...(typeof s["id"] === "string" ? { id: s["id"] } : {}),
    ...(typeof s["k"] === "string" ? { k: s["k"] } : {}),
  }),
  head: () => {
    const h = pageHead("התור שלי | סברינה", "צפייה בתור וביטולו.");
    return {
      meta: [
        ...h.meta,
        { name: "robots", content: "noindex" },
        { name: "referrer", content: "no-referrer" },
      ],
    };
  },
  component: Manage,
});

function Manage() {
  const { id, k } = Route.useSearch();
  const qc = useQueryClient();
  const clinic = useClinic();
  const read = useServerFn(getManagedAppointment);
  const cancel = useServerFn(cancelManagedAppointment);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const q = useQuery({
    queryKey: ["managed", id, k],
    enabled: !!id && !!k,
    retry: false,
    queryFn: () => read({ data: { id: id!, key: k! } }),
  });
  const call = (
    <a className="secondary" href={`tel:${clinic.phone}`}>
      <Phone size={18} />
      חיוג לקליניקה
    </a>
  );

  async function doCancel() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    const res = await cancel({ data: { id: id!, key: k! } }).catch(() => ({ ok: false }));
    setBusy(false);
    if (!res.ok) {
      setFailed(true);
      return;
    }
    setConfirming(false);
    void qc.invalidateQueries({ queryKey: ["managed", id, k] });
    void qc.invalidateQueries({ queryKey: ["busy"] });
  }

  if (id && k && q.isPending)
    return (
      <div className="page-wrap narrow">
        <Loading />
      </div>
    );
  if (q.isError)
    return (
      <div className="page-wrap narrow">
        <StateCard
          title="לא הצלחנו לטעון את התור"
          action={
            <button className="primary" onClick={() => void q.refetch()}>
              לנסות שוב
            </button>
          }
        >
          בדקי את החיבור לאינטרנט.
        </StateCard>
      </div>
    );
  const a = q.data;
  if (!a)
    return (
      <div className="page-wrap narrow">
        <StateCard title="הקישור אינו תקין" action={call}>
          פתחי שוב את הקישור מהמייל, או התקשרי אלינו.
        </StateCard>
      </div>
    );
  const active = a.status === "confirmed";
  return (
    <div className="page-wrap narrow">
      <div className="gold-frame confirm-card manage-card">
        <span className="eyebrow">התור שלך</span>
        <h1>{a.serviceName}</h1>
        <p className="next-when">
          {fmtDate(a.start)} · <bdi>{fmtTime(a.start)}</bdi>
        </p>
        {!active ? (
          <>
            <p role="status" className="notice-warn">
              התור בוטל.
            </p>
            <Link to="/booking" search={{ service: a.serviceId }} className="primary">
              קביעת תור חדש
            </Link>
          </>
        ) : (
          <>
            <div className="confirm-actions">
              <button
                className="primary"
                onClick={() =>
                  downloadIcs({
                    id: id!,
                    title: `${a.serviceName} בסברינה`,
                    start: a.start,
                    end: a.end,
                    ...(clinic.address ? { location: clinic.address } : {}),
                  })
                }
              >
                <CalendarPlus size={19} />
                הוספה ליומן
              </button>
              {call}
            </div>
            {!a.canCancel ? (
              <p className="field-hint">
                נותרו פחות מ-24 שעות לתור, ולכן לא ניתן לבטל באתר. התקשרי אלינו.
              </p>
            ) : !confirming ? (
              <button className="text-link danger" onClick={() => setConfirming(true)}>
                ביטול התור
              </button>
            ) : (
              <div role="group" aria-label="אישור ביטול">
                <p>לבטל את התור? השעה תתפנה ללקוחות אחרות.</p>
                <div className="confirm-actions">
                  <button
                    className="primary danger-bg"
                    disabled={busy}
                    onClick={() => void doCancel()}
                  >
                    {busy ? "מבטלת…" : "כן, לבטל"}
                  </button>
                  <button className="secondary" onClick={() => setConfirming(false)}>
                    להשאיר את התור
                  </button>
                </div>
              </div>
            )}
            {failed && (
              <p role="alert" className="notice-error">
                לא הצלחנו לבטל את התור. נסי שוב או התקשרי אלינו.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
