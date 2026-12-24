import { describe, expect, it } from "vitest";
import {
  fmtMin,
  ilParts,
  slotsFor,
  windowsFor,
  zonedToUtc,
  type HoursRow,
  type SpecialRow,
} from "@/lib/time";

const hours: HoursRow[] = [
  { day_of_week: 0, start_time: "09:00:00", end_time: "13:00:00", is_working: true },
  { day_of_week: 0, start_time: "16:00:00", end_time: "18:00:00", is_working: true },
  { day_of_week: 6, start_time: "09:00:00", end_time: "18:00:00", is_working: false },
];
const sunday = "2027-01-03"; // a Sunday, winter time (UTC+2)
const before = zonedToUtc("2027-01-01", 0).getTime();
const times = (s: { minutes: number }[]) => s.map((x) => fmtMin(x.minutes));

describe("Bookable times", () => {
  it("offers 15-minute starts whose treatment ends inside the opening hours", () => {
    const slots = times(slotsFor(sunday, 60, windowsFor(sunday, hours, []), [], before));
    expect(slots[0]).toBe("09:00");
    expect(slots[1]).toBe("09:15");
    expect(slots).toContain("12:00");
    expect(slots).not.toContain("12:15"); // would end after 13:00
    expect(slots).not.toContain("13:00"); // the break between ranges
    expect(slots.at(-1)).toBe("17:00");
  });

  it("hides times that overlap an existing appointment or block", () => {
    const busy = [
      { start: zonedToUtc(sunday, 600).getTime(), end: zonedToUtc(sunday, 660).getTime() },
    ]; // 10:00-11:00
    const slots = times(slotsFor(sunday, 30, windowsFor(sunday, hours, []), busy, before));
    expect(slots).toContain("09:30");
    expect(slots).not.toContain("09:45");
    expect(slots).not.toContain("10:30");
    expect(slots).toContain("11:00");
  });

  it("never offers two overlapping appointments: a taken time blocks every start that would touch it", () => {
    const taken = {
      start: zonedToUtc(sunday, 9 * 60 + 30).getTime(),
      end: zonedToUtc(sunday, 10 * 60 + 15).getTime(),
    }; // 09:30-10:15
    const slots = slotsFor(sunday, 45, windowsFor(sunday, hours, []), [taken], before);
    for (const s of slots) {
      const start = Date.parse(s.iso),
        end = start + 45 * 60000;
      expect(start < taken.end && end > taken.start).toBe(false);
    }
    expect(times(slots)).not.toContain("09:00"); // would end at 09:45, inside the taken time
    expect(times(slots)).toContain("10:15"); // starts exactly when the taken time ends
  });

  it("hides times that already passed and days beyond 60 days", () => {
    const now = zonedToUtc(sunday, 10 * 60 + 5).getTime();
    expect(times(slotsFor(sunday, 30, windowsFor(sunday, hours, []), [], now))[0]).toBe("10:15");
    const far = zonedToUtc("2026-10-01", 0).getTime();
    expect(slotsFor(sunday, 30, windowsFor(sunday, hours, []), [], far)).toHaveLength(0);
  });

  it("uses special hours instead of the weekly hours on that date, and keeps closed days closed", () => {
    const special: SpecialRow[] = [
      { date: sunday, start_time: "10:00:00", end_time: "11:00:00", is_working: true },
    ];
    expect(times(slotsFor(sunday, 30, windowsFor(sunday, hours, special), [], before))).toEqual([
      "10:00",
      "10:15",
      "10:30",
    ]);
    const closed: SpecialRow[] = [
      { date: sunday, start_time: "00:00:00", end_time: "23:59:00", is_working: false },
    ];
    expect(windowsFor(sunday, hours, closed)).toEqual([]);
    expect(windowsFor("2027-01-02", hours, [])).toEqual([]); // Saturday
  });

  it("keeps clinic time across the summer clock change, whatever the device time zone", () => {
    expect(zonedToUtc("2027-01-03", 540).toISOString()).toBe("2027-01-03T07:00:00.000Z"); // UTC+2
    expect(zonedToUtc("2027-07-04", 540).toISOString()).toBe("2027-07-04T06:00:00.000Z"); // UTC+3
    expect(ilParts("2027-07-04T21:30:00Z")).toEqual({ date: "2027-07-05", minutes: 30 });
  });
});
