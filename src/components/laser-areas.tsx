import { Check } from "lucide-react";
import { Modal } from "@/components/modal";
import { laserAreas } from "@/lib/clinic-config";

/** A whole-group choice replaces the single areas of its group, and the other way round. */
function toggle(chosen: string[], area: string): string[] {
  if (chosen.includes(area)) return chosen.filter((a) => a !== area);
  const group = laserAreas.find((g) => g.areas.includes(area));
  if (!group) return chosen;
  const drop = area === group.all ? group.areas : [group.all ?? ""];
  return [...chosen.filter((a) => !drop.includes(a)), area];
}

/** Choosing the areas of a laser treatment: face and body, as many as wanted. */
export function LaserAreas({
  open,
  title,
  chosen,
  onChange,
  onClose,
  onDone,
}: {
  open: boolean;
  title: string;
  chosen: string[];
  onChange: (areas: string[]) => void;
  onClose: () => void;
  onDone: () => void;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={title}
      description="אילו אזורים לטפל? אפשר לבחור כמה."
      footer={
        <div className="areas-footer">
          <button className="primary" disabled={!chosen.length} onClick={onDone}>
            {chosen.length ? `המשך (${chosen.length})` : "בחרי אזור אחד לפחות"}
          </button>
        </div>
      }
    >
      {laserAreas.map((group) => (
        <div key={group.name} className="area-group" role="group" aria-label={group.name}>
          <h3>{group.name}</h3>
          <div className="area-grid">
            {group.areas.map((area) => (
              <button
                key={area}
                type="button"
                className="area"
                aria-pressed={chosen.includes(area)}
                onClick={() => onChange(toggle(chosen, area))}
              >
                <Check size={14} aria-hidden="true" />
                {area}
              </button>
            ))}
          </div>
        </div>
      ))}
    </Modal>
  );
}
