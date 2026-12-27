import { Link } from "@tanstack/react-router";
import { Check, LogIn } from "lucide-react";
import { Loading } from "@/components/clinic";
import { Modal } from "@/components/modal";
import { areasMinutes, toggleArea, type ServiceArea } from "@/lib/laser";

/**
 * Booking a laser treatment: signed-in customers choose its areas, face and body, as many as
 * wanted. A guest is invited to sign in first and comes back to this window.
 */
export function LaserAreas({
  open,
  greeting,
  service,
  areas,
  chosen,
  signedIn,
  onChange,
  onClose,
  onDone,
}: {
  open: boolean;
  greeting: string;
  service: { id: string; name: string; duration_minutes: number | null } | null;
  /** null while the list is loading. */
  areas: ServiceArea[] | null;
  chosen: string[];
  /** null while the sign-in state is still unknown. */
  signedIn: boolean | null;
  onChange: (areas: string[]) => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const picked = areas?.filter((a) => chosen.includes(a.name)) ?? [];
  const groups = [...new Set((areas ?? []).map((a) => a.group_name))];
  const timed = picked.length > 0 && picked.every((a) => a.minutes);
  const minutes = areasMinutes(service?.duration_minutes ?? 0, picked);
  return (
    <Modal
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={signedIn ? greeting : (service?.name ?? "")}
      description={
        signedIn
          ? `אילו אזורים לטפל ב${service?.name ?? "טיפול"}? אפשר לבחור כמה.`
          : "קביעת תור לטיפול לייזר פתוחה ללקוחות רשומות."
      }
      footer={
        signedIn && areas ? (
          <div className="areas-footer">
            <button className="primary" disabled={!picked.length} onClick={onDone}>
              {!picked.length
                ? "בחרי אזור אחד לפחות"
                : timed
                  ? `המשך · ${minutes} דקות`
                  : `המשך (${picked.length})`}
            </button>
          </div>
        ) : undefined
      }
    >
      {signedIn === false ? (
        <div className="areas-login">
          <p>נכנסים לחשבון או פותחים אחד בדקה, ומיד חוזרים לכאן לבחור אזורים ושעה.</p>
          <Link
            to="/auth"
            search={{ redirect: `/booking?a=${service?.id ?? ""}` }}
            className="primary"
          >
            <LogIn size={18} />
            כניסה או הרשמה
          </Link>
        </div>
      ) : signedIn === null || !areas ? (
        <Loading rows={3} />
      ) : (
        groups.map((group) => (
          <div key={group} className="area-group" role="group" aria-label={group}>
            <h3>{group}</h3>
            <div className="area-grid">
              {areas
                .filter((a) => a.group_name === group)
                .map((a) => (
                  <button
                    key={a.name}
                    type="button"
                    className="area"
                    aria-pressed={chosen.includes(a.name)}
                    onClick={() => onChange(toggleArea(areas, chosen, a.name))}
                  >
                    <Check size={14} aria-hidden="true" />
                    {a.name}
                  </button>
                ))}
            </div>
          </div>
        ))
      )}
    </Modal>
  );
}
