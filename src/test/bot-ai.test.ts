import { describe, expect, it } from "vitest";
import { classify, PHRASES, scrub, toPhrase, TREATMENTS } from "@/lib/bot-ai";
import { reply, type BotData } from "@/lib/bot";

const answering = (body: unknown, status = 200) =>
  (async () =>
    new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(body) }] } }] }),
      { status },
    )) as unknown as typeof fetch;

describe("free-wording understanding", () => {
  it("returns only the assistant's own questions", async () => {
    expect(await classify("מתי אתן עובדות", "k", undefined, answering({ q: 0, t: 0 }))).toBe(
      "שעות פתיחה",
    );
    expect(await classify("x", "k", undefined, answering({ q: -1, t: 0 }))).toBeNull();
    expect(await classify("x", "k", undefined, answering({ q: 99, t: 0 }))).toBeNull();
  });
  it("falls back quietly when the quota is used up", async () => {
    expect(await classify("x", "k", undefined, answering({}, 429))).toBeNull();
  });
  it("does not send phone numbers or mail addresses out", () => {
    expect(scrub("אני 054-8499731 a@b.com")).not.toMatch(/054|@/);
  });
  it("every question it can pick is one the assistant understands", () => {
    const data: BotData = {
      services: [
        { id: "1", name: "שעווה", price: 50, duration_minutes: 30, is_active: true },
      ] as unknown as BotData["services"],
      products: [],
      hours: { hours: [], special: [], closed: [] },
      clinic: {
        phone: "0500000000",
        address: "",
        email: "",
        ownerName: "",
        accessibilityContact: "",
      },
      busy: [],
      now: Date.now(),
    };
    for (const [q, phrase] of PHRASES.entries()) {
      const said = toPhrase(q, phrase === "מה זה" ? TREATMENTS.indexOf("לייזר") : 0)!;
      expect(reply(said, data, { subject: "laser" }).unknown, said).toBeFalsy();
    }
  });
});
