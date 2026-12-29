import { describe, expect, it } from "vitest";
import { weeklyHours } from "@/lib/opening-hours";
import { normPhone, validPhone } from "@/lib/time";

const day = (day_of_week: number, start_time: string, end_time: string, is_working = true) => ({
  day_of_week,
  start_time,
  end_time,
  is_working,
});

describe("opening hours on the home page", () => {
  it("joins neighbouring days and keeps Shabbat closed", () => {
    const hours = [0, 1, 2, 3, 4].map((d) => day(d, "09:00:00", "18:00:00"));
    expect(
      weeklyHours([...hours, day(5, "09:00:00", "13:00:00"), day(6, "09:00:00", "18:00:00")]),
    ).toEqual([
      { days: "ראשון–חמישי", hours: "09:00–18:00" },
      { days: "שישי", hours: "09:00–13:00" },
      { days: "מוצ״ש", hours: "סגור" },
    ]);
  });
});

describe("phone numbers filled in by the phone itself", () => {
  it("accepts the international form", () => {
    for (const p of ["+972 54-849-9731", "972548499731", "+972 054 849 9731", "054-849 9731"]) {
      expect(normPhone(p)).toBe("0548499731");
      expect(validPhone(p)).toBe(true);
    }
  });
});
