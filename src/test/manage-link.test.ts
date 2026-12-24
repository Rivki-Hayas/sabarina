import { describe, expect, it } from "vitest";
import { manageKey, validManageKey } from "@/lib/manage-link.server";

const id = "00000000-0000-4000-8000-000000000001";
describe("personal appointment link", () => {
  it("opens only its own appointment", async () => {
    const key = await manageKey(id, "secret");
    expect(await validManageKey(id, key, "secret")).toBe(true);
    expect(await validManageKey(id.replace(/1$/, "2"), key, "secret")).toBe(false);
  });
  it("refuses a guessed, shortened or foreign key", async () => {
    const key = await manageKey(id, "secret");
    for (const bad of ["", key.slice(0, -1), `${key}x`, await manageKey(id, "other")])
      expect(await validManageKey(id, bad, "secret")).toBe(false);
  });
});
