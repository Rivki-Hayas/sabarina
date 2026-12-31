import { beforeEach, describe, expect, it, vi } from "vitest";

const sync = vi.hoisted(() => vi.fn());
vi.mock("@/lib/reminders.server", () => ({
  syncReminder: sync,
  syncPendingReminders: vi.fn(),
  failedDeliveries: vi.fn(),
}));

import { syncVisibleReminder } from "@/lib/reminder-access.server";

/** A signed-in user's client: the database rules decide which appointments it returns. */
const client = (visible: string[]) =>
  ({
    from: () => ({
      select: () => ({
        eq: (_: string, id: string) => ({
          maybeSingle: async () => ({ data: visible.includes(id) ? { id } : null, error: null }),
        }),
      }),
    }),
  }) as unknown as Parameters<typeof syncVisibleReminder>[0];

beforeEach(() => sync.mockReset().mockResolvedValue("scheduled"));

describe("Who may update an appointment's reminder", () => {
  it("allows an appointment the caller may see, without telling its reminder state", async () => {
    expect(await syncVisibleReminder(client(["mine"]), "mine")).toEqual({ ok: true });
    expect(sync).toHaveBeenCalledWith("mine");
  });
  it("refuses another customer's appointment and touches nothing", async () => {
    await expect(syncVisibleReminder(client(["mine"]), "hers")).rejects.toThrow("Unauthorized");
    expect(sync).not.toHaveBeenCalled();
  });
});
