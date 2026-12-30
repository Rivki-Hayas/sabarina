import { describe, expect, it } from "vitest";
import { groupOf, toMin, zonedToUtc } from "@/lib/time";

const slot = (date: string, t: string) => ({
  minutes: toMin(t),
  iso: zonedToUtc(date, toMin(t)).toISOString(),
});
const parts = (date: string, times: string[]) => times.map((t) => groupOf(slot(date, t)));

describe("booking day parts", () => {
  it("splits a weekday into morning, noon and evening", () => {
    expect(parts("2027-01-05", ["10:00", "14:15"])).toEqual(["בוקר", "בוקר"]);
    expect(parts("2027-01-05", ["14:30", "16:00", "18:45"])).toEqual([
      "צהריים",
      "צהריים",
      "צהריים",
    ]);
    expect(parts("2027-01-05", ["19:00", "22:00"])).toEqual(["ערב", "ערב"]);
  });
  it("treats Saturday night as evening", () => {
    expect(parts("2027-01-02", ["18:30"])).toEqual(["ערב"]);
  });
});
