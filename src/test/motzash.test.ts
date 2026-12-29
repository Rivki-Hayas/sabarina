import { describe, expect, it } from "vitest";
import {
  fmtMin,
  motzashFrom,
  motzashNote,
  motzashProblem,
  slotsFor,
  windowsFor,
  zonedToUtc,
  type ClosedRow,
} from "@/lib/time";

const WINTER = "2027-01-02",
  SUMMER = "2027-06-19",
  CHAG_NIGHT = "2032-05-15"; // Shavuot begins as this Shabbat ends
const opened = (date: string): ClosedRow => ({ date, is_closed: false, kind: "shabbat" });
const shavuot: ClosedRow = { date: "2032-05-16", is_closed: true, kind: "holiday" };
const hours = [{ day_of_week: 6, start_time: "17:00", end_time: "23:00", is_working: true }];
const firstSlot = (date: string, rows: ClosedRow[]) => {
  const now = zonedToUtc(date, 0).getTime() - 86400000;
  const slot = slotsFor(date, 30, windowsFor(date, hours, [], rows), [], now)[0];
  return slot && fmtMin(slot.minutes);
};

describe("Saturday night opens an hour after Shabbat ends", () => {
  // Shabbat ends by Rabbeinu Tam at about 18:05 and 21:15 on these two dates.
  it("in winter", () => {
    expect(fmtMin(motzashFrom(WINTER)!)).toBe("19:15");
    expect(firstSlot(WINTER, [opened(WINTER)])).toBe("19:15");
  });
  it("in summer time", () => {
    expect(fmtMin(motzashFrom(SUMMER)!)).toBe("22:30");
    expect(firstSlot(SUMMER, [opened(SUMMER)])).toBe("22:30");
  });
  it("has nothing left when the opening hours end first", () => {
    const early = [{ day_of_week: 6, start_time: "17:00", end_time: "21:00", is_working: true }];
    expect(windowsFor(SUMMER, early, [], [opened(SUMMER)])).toEqual([]);
  });
  it("refuses an earlier appointment, and no other day", () => {
    const at = (date: string, m: number) => zonedToUtc(date, m).toISOString();
    expect(motzashProblem(at(WINTER, 19 * 60), [])).toContain("19:15");
    expect(motzashProblem(at(WINTER, 19 * 60 + 15), [])).toBeNull();
    expect(motzashProblem(at("2027-01-03", 9 * 60), [])).toBeNull();
  });
  it("takes no appointments when a festival begins that night", () => {
    const rows = [opened(CHAG_NIGHT), shavuot];
    expect(windowsFor(CHAG_NIGHT, hours, [], rows)).toEqual([]);
    expect(motzashProblem(zonedToUtc(CHAG_NIGHT, 22 * 60).toISOString(), rows)).toContain("חג");
    expect(motzashNote(CHAG_NIGHT, rows)).toContain("אין תורים");
  });
  it("treats a night into chol hamoed the same way", () => {
    const rows: ClosedRow[] = [{ date: "2027-04-25", is_closed: true, kind: "chol_hamoed" }];
    expect(windowsFor("2027-04-24", hours, [], [opened("2027-04-24"), ...rows])).toEqual([]);
  });
});
