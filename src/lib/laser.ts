import { laserAreas } from "./clinic-config";

/** One bookable area of a laser treatment. `minutes` is null until the manager sets its time. */
export type ServiceArea = {
  id: string;
  service_id: string;
  group_name: string;
  name: string;
  minutes: number | null;
  /** Stands for its whole group, so it is not chosen together with the single areas. */
  covers_group: boolean;
  sort_order: number;
};

/** The known areas, shown until the manager's own list exists in the database. */
export const defaultAreas = (serviceId: string): ServiceArea[] =>
  laserAreas
    .flatMap((g) => g.areas.map((name) => ({ name, group: g.name, covers: name === g.all })))
    .map((a, i) => ({
      id: "",
      service_id: serviceId,
      group_name: a.group,
      name: a.name,
      minutes: null,
      covers_group: a.covers,
      sort_order: i + 1,
    }));

/**
 * Length of an appointment for the chosen areas: their sum. While any of them has no time yet,
 * never shorter than the treatment itself. book_appointment_verified applies the same rule.
 */
export function areasMinutes(base: number, chosen: { minutes: number | null }[]): number {
  if (!chosen.length) return base;
  const total = chosen.reduce((sum, a) => sum + (a.minutes ?? 0), 0);
  return chosen.every((a) => a.minutes) ? total : Math.max(base, total);
}

/** Choosing a whole-group area replaces the single ones of its group, and the other way round. */
export function toggleArea(areas: ServiceArea[], chosen: string[], name: string): string[] {
  if (chosen.includes(name)) return chosen.filter((n) => n !== name);
  const picked = areas.find((a) => a.name === name);
  if (!picked) return chosen;
  const drop = new Set(
    areas
      .filter((a) => a.group_name === picked.group_name && (picked.covers_group || a.covers_group))
      .map((a) => a.name),
  );
  return [...chosen.filter((n) => !drop.has(n)), name];
}

/** The areas table is created through Lovable; until then the database answers that it is unknown. */
export const isMissingTable = (error: { code?: string }) =>
  error.code === "42P01" || error.code === "PGRST205";
