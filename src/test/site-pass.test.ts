import { describe, expect, it } from "vitest";
import { readPass, signPass } from "@/lib/site-pass";

const secret = "test-secret";

describe("development mode pass", () => {
  it("reads back what was signed", async () => {
    const value = await signPass({ kind: "e", subject: "a.b@example.com" }, 60, secret);
    expect(await readPass(value, secret)).toEqual({ kind: "e", subject: "a.b@example.com" });
  });

  it("refuses an expired, altered, foreign or missing pass", async () => {
    const value = await signPass({ kind: "e", subject: "a@example.com" }, 60, secret, 0);
    expect(await readPass(value, secret, 61_000)).toBeNull();
    const live = await signPass({ kind: "e", subject: "a@example.com" }, 60, secret);
    expect(await readPass(live.replace(/^e\./, "u."), secret)).toBeNull();
    expect(await readPass(live, "other-secret")).toBeNull();
    expect(await readPass(`${live}.x`, secret)).toBeNull();
    expect(await readPass(undefined, secret)).toBeNull();
  });
});
