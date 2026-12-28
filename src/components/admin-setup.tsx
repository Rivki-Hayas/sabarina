import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useClinic } from "@/hooks/use-clinic";
import { fetchServices } from "@/lib/admin";

/** What the manager still has to fill in before customers see a complete site. Hidden when nothing is missing. */
export function AdminSetup() {
  const clinic = useClinic();
  const q = useQuery({ queryKey: ["admin", "services"], queryFn: fetchServices });
  const noPrice = (q.data ?? []).filter((s) => s.is_active && !Number(s.price)).length;
  if (!noPrice && clinic.email && clinic.address) return null;
  return (
    <section className="affected setup-note" aria-label="להשלמה">
      <strong>כדי שהאתר יהיה מוכן ללקוחות:</strong>
      <ul>
        {noPrice > 0 && (
          <li>
            <Link to="/admin/services" className="inline-link">
              להזין מחיר ומשך
            </Link>{" "}
            ({noPrice} טיפולים פעילים בלי מחיר)
          </li>
        )}
        {!clinic.email && (
          <li>
            <Link to="/admin/details" className="inline-link">
              להזין מייל של הקליניקה
            </Link>
            , כדי לקבל התראה על כל תור חדש או ביטול
          </li>
        )}
        {!clinic.address && (
          <li>
            <Link to="/admin/details" className="inline-link">
              להזין כתובת
            </Link>
            , לניווט ולאישור התור
          </li>
        )}
      </ul>
    </section>
  );
}
