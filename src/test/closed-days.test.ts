import { describe, expect, it } from "vitest";
import { closedCalendar, onClosedDates, type ClosedDay } from "@/lib/closed-days";
import { holidaysOfHebrewYear } from "@/lib/holidays";
import { isClosedDate, publicClosedRow, slotsFor, windowsFor, zonedToUtc, type HoursRow } from "@/lib/time";

const everyDay: HoursRow[] = Array.from({ length: 7 }, (_, d) => ({
  day_of_week: d,
  start_time: "09:00:00",
  end_time: "17:00:00",
  is_working: true,
}));
const y5787 = holidaysOfHebrewYear(5787),
  y5788 = holidaysOfHebrewYear(5788);
const rows: ClosedDay[] = [...y5787, ...y5788].map((h) => ({ ...h, is_closed: true }));
const reasonOn = (date: string) => rows.find((r) => r.date === date)?.reason;
const before = zonedToUtc("2027-03-20", 0).getTime();

describe("Shabbat and festival closing", () => {
  it("follows the Hebrew calendar of Israel for festivals, their eves and chol hamoed", () => {
    expect(reasonOn("2027-04-21")).toBe("ערב פסח");
    expect(reasonOn("2027-04-22")).toBe("פסח");
    expect(["2027-04-23", "2027-04-24", "2027-04-25", "2027-04-26"].map(reasonOn)).toEqual(
      Array(4).fill("חול המועד פסח"),
    );
    expect(reasonOn("2027-04-28")).toBe("שביעי של פסח");
    expect(reasonOn("2027-04-29")).toBeUndefined(); // one festival day in Israel
    expect(reasonOn("2027-06-11")).toBe("שבועות");
    expect(reasonOn("2027-10-01")).toBe("ערב ראש השנה");
    expect([reasonOn("2027-10-02"), reasonOn("2027-10-03")]).toEqual(["ראש השנה", "ראש השנה"]);
    expect(reasonOn("2027-10-11")).toBe("יום כיפור");
    expect(reasonOn("2027-10-16")).toBe("סוכות");
    expect(reasonOn("2027-10-23")).toBe("שמיני עצרת ושמחת תורה");
  });

  it("offers no times on a festival, on its eve, on chol hamoed or on Shabbat, even when the weekly hours are open", () => {
    for (const date of [
      "2027-04-21",
      "2027-04-22",
      "2027-04-25",
      "2027-04-24" /* Shabbat chol hamoed */,
      "2027-05-01" /* plain Shabbat */,
    ]) {
      expect(slotsFor(date, 30, windowsFor(date, everyDay, [], rows), [], before)).toHaveLength(0);
    }
    expect(
      slotsFor("2027-04-29", 30, windowsFor("2027-04-29", everyDay, [], rows), [], before).length,
    ).toBeGreaterThan(0);
  });

  it("keeps special hours from opening a closed date", () => {
    const special = [
      { date: "2027-04-22", start_time: "09:00:00", end_time: "12:00:00", is_working: true },
    ];
    expect(windowsFor("2027-04-22", everyDay, special, rows)).toEqual([]);
  });

  it("lets the manager open a festival or a Shabbat, and close them again", () => {
    const opened: ClosedDay[] = [
      ...rows.filter((r) => r.date !== "2027-04-25"),
      { date: "2027-04-25", reason: "חול המועד פסח", kind: "chol_hamoed", is_closed: false },
      { date: "2027-05-01", reason: "שבת", kind: "shabbat", is_closed: false },
    ];
    expect(isClosedDate("2027-04-25", opened)).toBe(false);
    expect(isClosedDate("2027-05-01", opened)).toBe(false);
    expect(isClosedDate("2027-05-08", opened)).toBe(true);
    expect(windowsFor("2027-04-25", everyDay, [], opened)).toHaveLength(1);
  });

  it("lists the coming year for the manager: every Shabbat and every festival day, in order", () => {
    const list = closedCalendar("2027-04-18", 14, rows);
    expect(list.map((d) => d.date)).toEqual([
      "2027-04-21",
      "2027-04-22",
      "2027-04-23",
      "2027-04-24",
      "2027-04-25",
      "2027-04-26",
      "2027-04-27",
      "2027-04-28",
      "2027-05-01",
    ]);
    expect(list.at(-1)).toMatchObject({ reason: "שבת", closed: true });
    expect(list.find((d) => d.date === "2027-04-24")?.reason).toBe("חול המועד פסח");
  });

  it("flags an existing appointment on a closed date instead of cancelling it", () => {
    const appts = [
      { id: "a", status: "confirmed", start_time: zonedToUtc("2027-04-22", 600).toISOString() },
      { id: "b", status: "confirmed", start_time: zonedToUtc("2027-04-29", 600).toISOString() },
      { id: "c", status: "cancelled", start_time: zonedToUtc("2027-04-22", 720).toISOString() },
    ];
    expect(onClosedDates(appts, rows).map((a) => a.id)).toEqual(["a"]);
    expect(appts[0]?.status).toBe("confirmed");
  });

  it("gives visitors the same hours without the manager's notes", () => {
    const open: ClosedDay[] = [
      ...rows.filter((r) => r.date !== "2027-04-24"),
      { date: "2027-04-24", reason: "הערה פרטית", kind: "manual", is_closed: false },
    ];
    const shown = open.map(publicClosedRow);
    for (const row of shown) expect(Object.keys(row).sort()).toEqual(["date", "holy", "is_closed"]);
    for (const { date } of closedCalendar("2027-04-18", 200, open))
      expect(windowsFor(date, everyDay, [], shown)).toEqual(windowsFor(date, everyDay, [], open));
  });
});
