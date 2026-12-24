import { describe, expect, it } from "vitest";
import { summarize, weekStartOf } from "@/lib/admin-summary";

// Wednesday 6 January 2027, 12:00 in the clinic (10:00 UTC, winter time).
const today = "2027-01-06";
const now = Date.parse("2027-01-06T10:00:00Z");
const appt = (start: string, status = "confirmed") => ({
  start_time: start,
  end_time: new Date(Date.parse(start) + 30 * 60000).toISOString(),
  status,
});

describe("management summary cards", () => {
  it("counts the clinic week from Sunday to Saturday", () => {
    expect(weekStartOf(today)).toBe("2027-01-03");
    const s = summarize(
      [
        appt("2027-01-03T08:00:00Z"),
        appt("2027-01-08T08:00:00Z"),
        appt("2027-01-10T08:00:00Z"),
        appt("2027-01-02T08:00:00Z"),
      ],
      today,
      now,
    );
    expect(s.weekCount).toBe(2);
    expect(s.weekLeft).toBe(1);
    expect(s.days.map((d) => d.count)).toEqual([1, 0, 0, 0, 0, 1, 0]);
  });
  it("leaves cancelled appointments out of today and of the week", () => {
    const s = summarize(
      [appt("2027-01-06T12:00:00Z", "cancelled"), appt("2027-01-06T13:00:00Z")],
      today,
      now,
    );
    expect(s.todayCount).toBe(1);
    expect(s.weekCount).toBe(1);
  });
  it("shows the earliest appointment of today that has not ended as the next one", () => {
    const late = appt("2027-01-06T14:00:00Z"),
      soon = appt("2027-01-06T11:00:00Z"),
      done = appt("2027-01-06T07:00:00Z");
    const s = summarize([late, done, soon], today, now);
    expect(s.todayCount).toBe(3);
    expect(s.todayLeft).toBe(2);
    expect(s.next).toBe(soon);
  });
  it("puts an appointment after midnight UTC on the clinic day it belongs to", () => {
    // 23:30 UTC on Tuesday is 01:30 on Wednesday in the clinic.
    expect(summarize([appt("2027-01-05T23:30:00Z")], today, now).todayCount).toBe(1);
  });
});
