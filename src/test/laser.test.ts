import { describe, expect, it } from "vitest";
import { areasMinutes, defaultAreas, toggleArea } from "@/lib/laser";
import { dayGreeting } from "@/lib/time";

describe("length of a laser appointment", () => {
  it("is the treatment itself with no areas", () => {
    expect(areasMinutes(30, [])).toBe(30);
  });
  it("is the sum once every chosen area has a time", () => {
    expect(areasMinutes(30, [{ minutes: 10 }, { minutes: 15 }])).toBe(25);
  });
  it("is never shorter than the treatment while a time is missing", () => {
    expect(areasMinutes(30, [{ minutes: 10 }, { minutes: null }])).toBe(30);
    expect(areasMinutes(30, [{ minutes: 45 }, { minutes: null }])).toBe(45);
  });
});

describe("choosing areas", () => {
  const areas = defaultAreas("s");
  it("swaps single face areas for the whole face and back, keeping the body", () => {
    const whole = toggleArea(areas, ["שפם", "גב"], "כל הפנים");
    expect(whole).toEqual(["גב", "כל הפנים"]);
    expect(toggleArea(areas, whole, "סנטר")).toEqual(["גב", "סנטר"]);
  });
  it("removes a chosen area", () => {
    expect(toggleArea(areas, ["גב"], "גב")).toEqual([]);
  });
});

describe("greeting by the hour in Israel", () => {
  // December: Israel is two hours ahead of UTC.
  it.each([
    ["04:00", "בוקר טוב"],
    ["10:30", "צהריים טובים"],
    ["14:30", "אחר צהריים טובים"],
    ["17:00", "ערב טוב"],
    ["21:00", "לילה טוב"],
  ])("%s UTC", (utc, words) => {
    expect(dayGreeting(Date.parse(`2026-12-27T${utc}:00Z`))).toBe(words);
  });
});
