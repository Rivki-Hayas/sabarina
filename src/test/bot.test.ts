import { describe, expect, it } from "vitest";
import { correct, reply, splitReply, type BotData } from "@/lib/bot";
import type { Service } from "@/lib/clinic.functions";
import { zonedToUtc } from "@/lib/time";

const service = (id: string, name: string, extra: Partial<Service> = {}): Service => ({
  id,
  name,
  description: null,
  duration_minutes: 30,
  price: 100,
  is_active: true,
  suitable_for: null,
  preparation: null,
  aftercare: null,
  important_info: null,
  sort_order: 0,
  ...extra,
});
// Sunday 27 December 2026, 08:00 in Israel. Open Sunday to Thursday, 09:00-19:00.
const now = zonedToUtc("2026-12-27", 8 * 60).getTime();
const data: BotData = {
  services: [
    service("face", "שעווה פנים"),
    service("brows", "עיצוב גבות", { price: 60, preparation: "להגיע בלי איפור" }),
    service("laser", "לייזר"),
  ],
  products: [
    { id: "p", name: "קרם לחות", description: null, price: 90, category: null, image: null },
  ],
  hours: {
    hours: [0, 1, 2, 3, 4].map((d) => ({
      day_of_week: d,
      start_time: "09:00",
      end_time: "19:00",
      is_working: true,
    })),
    special: [],
    closed: [],
  },
  clinic: { phone: "0548499731", address: "", email: "", ownerName: "", accessibilityContact: "" },
  busy: [],
  now,
};
const at = (date: string, minutes: number) => zonedToUtc(date, minutes).toISOString();
const slotOf = (r: ReturnType<typeof reply>) => {
  const l = r.links?.[0];
  return l && "search" in l && "at" in l.search ? l.search.at : undefined;
};

describe("site assistant", () => {
  it("asks which treatment, then offers the nearest free time", () => {
    const first = reply("מתי תור?", data);
    expect(first.chips).toEqual(["שעווה פנים", "עיצוב גבות", "לייזר"]);
    const second = reply("עיצוב גבות", data, first.memory);
    expect(slotOf(second)).toBe(at("2026-12-27", 9 * 60));
  });
  it("skips taken times and follows the day and part of day asked for", () => {
    const busy = [
      {
        start: Date.parse(at("2026-12-27", 9 * 60)),
        end: Date.parse(at("2026-12-27", 10 * 60)),
      },
    ];
    expect(slotOf(reply("מתי תור לגבות", { ...data, busy }))).toBe(at("2026-12-27", 10 * 60));
    expect(slotOf(reply("יש תור לגבות מחר בערב?", data))).toBe(at("2026-12-28", 17 * 60 + 30));
    expect(slotOf(reply("תור לגבות ביום שלישי אחר הצהריים", data))).toBe(at("2026-12-29", 16 * 60));
  });
  it("says so when the asked day is closed", () => {
    const r = reply("יש תור לגבות בשבת?", data);
    expect(r.text).toContain("לא מצאתי שעה פנויה במועד שביקשת");
  });
  it("never claims a time it could not check", () => {
    expect(reply("מתי תור לגבות", { ...data, busy: null }).text).toContain("לא הצלחתי לבדוק");
  });
  it("sends laser to the areas window", () => {
    const l = reply("מתי תור ללייזר", data).links?.[0];
    expect(l && "search" in l && l.search).toEqual({ a: "laser", at: "next" });
  });
  it("answers from the site only", () => {
    expect(reply("כמה עולה עיצוב גבות?", data).text).toBe("עיצוב גבות: ₪60");
    expect(reply("כמה עולה קרם לחות", data).text).toContain("₪90");
    expect(reply("איך להתכונן לגבות", data).text).toContain("להגיע בלי איפור");
    expect(reply("שעות פתיחה", data).text).toContain("09:00–19:00");
    expect(reply("איפה אתן?", data).text).toContain("עוד לא מופיעה באתר");
    expect(reply("יש לכם חניה?", data).text).toContain("אין לי מידע");
  });
  it("carries on from the times it suggested", () => {
    const offer = reply("מתי תור לגבות", data);
    expect(offer.links).toHaveLength(3);
    const later = reply("יש מאוחר יותר?", data, offer.memory);
    expect(slotOf(later)! > slotOf(offer)!).toBe(true);
    expect(slotOf(reply("יום אחר", data, offer.memory))! >= at("2026-12-29", 0)).toBe(true);
    expect(slotOf(reply("ומה עם מחר בבוקר?", data, offer.memory))).toBe(at("2026-12-28", 9 * 60));
    expect(reply("כן", data, offer.memory).links).toEqual(offer.links);
  });
  it("chats warmly and stays honest about what it is", () => {
    expect(reply("היי מה שלומך", data).text).toContain("ברוך ה׳");
    expect(reply("את אמיתית?", data).text).toContain("לא אדם אמיתי");
    expect(reply("תודה רבה", data).chips).toBeUndefined();
    expect(reply("להיות או לא", data).text).not.toContain("איזה כיף שבאת");
  });
  it("forgives small slips", () => {
    expect(correct("שעוה לזר גבת כתובט")).toBe("שעווה לייזר גבות כתובת");
    expect(reply("כמה עולה עיצוב גבת", data).text).toBe("עיצוב גבות: ₪60");
    const l = reply("תור ללזר", data).links?.[0];
    expect(l && "search" in l && l.search).toEqual({ a: "laser", at: "next" });
  });
  it("answers two questions in one message", () => {
    const r = reply("כמה עולה עיצוב גבות ומתי יש תור?", data);
    expect(r.text).toContain("₪60");
    expect(slotOf(r)).toBe(at("2026-12-27", 9 * 60));
    const both = reply("איפה אתן ומה שעות הפתיחה?", data).text;
    expect(both).toContain("09:00–19:00");
    expect(both).toContain("הכתובת");
  });
  it("sends a long answer as two messages", () => {
    expect(splitReply("היי")).toEqual(["היי"]);
    const parts = splitReply(reply("מתי תור לגבות", data).text);
    expect(parts).toHaveLength(2);
    expect(splitReply(reply("שעות פתיחה", data).text)[0]).toContain("09:00–19:00");
  });
  it("shares in a happy occasion, without emojis", () => {
    const r = reply("יש לי חתונה, מתי תור?", data);
    expect(r.text).toContain("מזל טוב");
    for (const m of ["היי", "תודה", "את אמיתית?", "מתי תור לגבות", "ביי", "מה שלומך"])
      expect(reply(m, data).text).not.toMatch(/\p{Extended_Pictographic}/u);
  });
  it("understands dates, hours and next week", () => {
    expect(slotOf(reply("תור לגבות ב-30.12 בשעה 17:00", data))).toBe(at("2026-12-30", 17 * 60));
    expect(slotOf(reply("יש תור לגבות מחר אחרי 4?", data))).toBe(at("2026-12-28", 16 * 60));
    expect(slotOf(reply("תור לגבות בשבוע הבא", data))).toBe(at("2027-01-03", 9 * 60));
    const offer = reply("מתי תור לגבות", data);
    expect(slotOf(reply("אולי ב-5?", data, offer.memory))).toBe(at("2026-12-27", 17 * 60));
  });
  it("keeps the subject of the conversation", () => {
    const price = reply("כמה עולה עיצוב גבות?", data);
    expect(reply("ומה עם שעווה פנים?", data, price.memory).text).toBe("שעווה פנים: ₪100");
    expect(reply("מחירון", data, price.memory).text).toContain("שעווה פנים");
    expect(reply("מה הכי זול?", data).text).toBe("עיצוב גבות: ₪60");
  });
  it("answers about one day's hours", () => {
    expect(reply("אתן פתוחות מחר?", data).text).toBe("מחר הקליניקה פתוחה 09:00–19:00.");
    expect(reply("פתוח בשבת?", data).text).toContain("סגורה");
  });
  it("asks when to book, and understands the question back", () => {
    const chip = "אני רוצה לקבוע תור";
    expect(reply("היי", data).chips?.[0]).toBe(chip);
    for (const said of [chip, "מתי תור"])
      expect(reply(said, data).chips).toEqual(["שעווה פנים", "עיצוב גבות", "לייזר"]);
    const price = reply("כמה עולה עיצוב גבות?", data);
    expect(slotOf(reply(chip, data, price.memory))).toBe(at("2026-12-27", 9 * 60));
  });
  it("likes a thank-you or a choice, not every message", () => {
    const first = reply("מתי תור?", data);
    expect(first.like).toBeUndefined();
    expect(reply("עיצוב גבות", data, first.memory).like).toBe(true);
    expect(reply("תודה רבה", data).like).toBe(true);
    expect(reply("כן", data, reply("מתי תור לגבות", data).memory).like).toBe(true);
    expect(reply("שעות פתיחה", data).like).toBeUndefined();
  });
  it("leaves health questions to a doctor and the clinic", () => {
    expect(reply("אפשר לעשות לייזר בהריון?", data).text).toContain("רופא");
  });
  it("explains cancelling instead of offering a new time", () => {
    expect(reply("אני רוצה לבטל תור", data).text).toContain("24 שעות");
  });
});

describe("explanations and follow-up questions", () => {
  it("explains a treatment and then gives the clinic's instructions", () => {
    const r = reply("מה זה לייזר?", data);
    expect(r.text).toContain("קרן אור");
    expect(r.text).toContain("ההנחיות לטיפול בלייזר");
    expect(r.text).toContain("להתקלח");
  });
  it("answers the question asked about the instructions", () => {
    const first = reply("מה זה לייזר?", data);
    const shower = reply("ואפשר להתקלח?", data, first.memory);
    expect(shower.text).toContain("לגבי מקלחת");
    expect(shower.text).not.toContain("למרוח קרם");
    expect(reply("ומתי מותר ללכת לים?", data, shower.memory).text).toContain("שיזוף");
    expect(reply("כמה טיפולים צריך", data, shower.memory).text).toContain("4 עד 6");
    expect(reply("איך מתכוננים?", data, first.memory).text).toContain("גילוח");
  });
  it("does not lend one treatment's instructions to another", () => {
    const first = reply("מה זה מיקרובליידינג", data);
    expect(reply("אפשר לעשות ספורט?", data, first.memory).text).toContain("אין לי הנחיה");
  });
  it("does not answer about one thing when asked about another", () => {
    const first = reply("מה זה לייזר?", data);
    expect(reply("מה זה פלזמה", data, first.memory).text).not.toContain("קרן אור");
    expect(reply("תסבירי לי איך זה עובד", data, first.memory).text).toContain("קרן אור");
  });
  it("still books after explaining", () => {
    const first = reply("מה זה לייזר?", data);
    const l = reply("אני רוצה לקבוע תור", data, first.memory).links?.[0];
    expect(l && "search" in l && l.search).toEqual({ a: "laser", at: "next" });
  });
});
