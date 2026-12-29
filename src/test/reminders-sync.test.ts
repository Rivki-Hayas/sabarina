import { beforeEach, describe, expect, it, vi } from "vitest";

type Appt = {
  id: string;
  service_id: string;
  customer_email: string | null;
  start_time: string;
  status: string;
  reminder_key: string | null;
};
const h = vi.hoisted(() => ({
  rows: [] as Appt[],
  clinic: [] as { address: string }[],
  send: vi.fn(),
  cancel: vi.fn(),
}));

vi.mock("@/integrations/supabase/client.server", () => {
  const from = (table: string) => {
    const filters: ((r: Record<string, unknown>) => boolean)[] = [];
    let patch: Partial<Appt> | null = null;
    const run = () => {
      const all = (table === "appointments"
        ? h.rows
        : table === "clinic_details"
          ? h.clinic
          : []) as unknown as Record<string, unknown>[];
      const found = all.filter((r) => filters.every((f) => f(r)));
      if (patch) found.forEach((r) => Object.assign(r, patch));
      return { data: found.map((r) => ({ ...r })), error: null };
    };
    const q = {
      select: () => q,
      order: () => q,
      limit: () => q,
      insert: () => Promise.resolve({ error: null }),
      update: (p: Partial<Appt>) => ((patch = p), q),
      eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), q),
      gt: (k: string, v: string) => (filters.push((r) => String(r[k]) > v), q),
      maybeSingle: () => Promise.resolve({ data: run().data[0] ?? null, error: null }),
      then: (ok: (v: ReturnType<typeof run>) => unknown) => Promise.resolve(run()).then(ok),
    };
    return q;
  };
  return { supabaseAdmin: { from } };
});
vi.mock("@/lib/email-templates/send-email", () => ({
  sendTemplateEmail: h.send,
  cancelTemplateEmail: h.cancel,
}));

import { syncPendingReminders, syncReminder } from "@/lib/reminders.server";

const HOUR = 3_600_000;
function appt(hoursAhead: number, over: Partial<Appt> = {}): Appt {
  const a = {
    id: "a1",
    service_id: "s1",
    customer_email: "c@example.com",
    start_time: new Date(Date.now() + hoursAhead * HOUR).toISOString(),
    status: "confirmed",
    reminder_key: null,
    ...over,
  };
  h.rows = [a];
  return a;
}
const oldKey = (a: Appt) => `appointment-reminder-${a.id}-${Date.parse(a.start_time)}-s1`;
const newKey = (a: Appt) => `appointment-reminder-v3-${a.id}-${Date.parse(a.start_time)}-s1`;
const held = (hoursAhead: number, over: Partial<Appt> = {}) => {
  const a = appt(hoursAhead, over);
  a.reminder_key = oldKey(a);
  return a;
};

beforeEach(() => {
  h.clinic = [];
  h.send.mockReset().mockResolvedValue({ sent: false, reason: "scheduled" });
  h.cancel.mockReset().mockResolvedValue({ cancelled: true, status: "cancelled" });
});

describe("replacing old-design reminders", () => {
  it("replaces a held one once", async () => {
    const a = held(100);
    await syncPendingReminders();
    await syncPendingReminders();
    expect(h.cancel).toHaveBeenCalledTimes(1);
    expect(h.send).toHaveBeenCalledTimes(1);
    expect(a.reminder_key).toBe(newKey(a));
  });
  it("sends nothing more when the old one was not taken back", async () => {
    const a = held(100);
    h.cancel.mockResolvedValue({ cancelled: false, status: "sent" });
    await syncPendingReminders();
    expect(h.send).not.toHaveBeenCalled();
    expect(a.reminder_key).toBe(oldKey(a));
  });
  it("changes nothing when the cancel call fails", async () => {
    const a = held(100);
    h.cancel.mockRejectedValue(new Error("down"));
    await syncPendingReminders();
    expect(h.send).not.toHaveBeenCalled();
    expect(a.reminder_key).toBe(oldKey(a));
  });
  it("tries again on the next run when the new one fails to send", async () => {
    const a = held(100);
    h.send.mockRejectedValueOnce(new Error("down"));
    await syncPendingReminders();
    expect(a.reminder_key).toBeNull();
    await syncPendingReminders();
    expect(a.reminder_key).toBe(newKey(a));
  });
  it("leaves close appointments with the reminder they have", async () => {
    held(40);
    await syncPendingReminders();
    await syncReminder("a1");
    expect(h.cancel).not.toHaveBeenCalled();
    expect(h.send).not.toHaveBeenCalled();
  });
});

describe("a new clinic address", () => {
  it("replaces the held reminder once, with the new address", async () => {
    h.clinic = [{ address: "old street 68" }];
    const a = appt(100);
    await syncPendingReminders();
    const before = a.reminder_key;
    h.clinic = [{ address: "old street 67" }];
    await syncPendingReminders();
    await syncPendingReminders();
    expect(h.cancel).toHaveBeenCalledTimes(1);
    expect(h.cancel).toHaveBeenCalledWith(before);
    expect(h.send).toHaveBeenCalledTimes(2);
    expect(h.send.mock.calls[1]?.[2].templateData.address).toBe("old street 67");
    expect(a.reminder_key).not.toBe(before);
  });
  it("leaves a close appointment with the reminder it has", async () => {
    h.clinic = [{ address: "old street 68" }];
    const a = held(40);
    await syncPendingReminders();
    expect(h.cancel).not.toHaveBeenCalled();
    expect(a.reminder_key).toBe(oldKey(a));
  });
});

describe("cancelled and moved appointments", () => {
  it("takes the reminder back after a cancel, also when the first try did not go through", async () => {
    const a = held(30);
    a.status = "cancelled";
    await syncPendingReminders();
    expect(h.cancel).toHaveBeenCalledWith(oldKey(a));
    expect(h.send).not.toHaveBeenCalled();
    expect(a.reminder_key).toBeNull();
  });
  it("replaces the reminder of a moved appointment with one for the new time", async () => {
    const a = held(100);
    const before = a.reminder_key;
    a.start_time = new Date(Date.parse(a.start_time) + 24 * HOUR).toISOString();
    await syncReminder("a1");
    expect(h.cancel).toHaveBeenCalledWith(before);
    expect(a.reminder_key).toBe(newKey(a));
  });
  it("takes back the old time when an appointment moved more than a month ahead", async () => {
    const a = held(100);
    a.start_time = new Date(Date.now() + 40 * 24 * HOUR).toISOString();
    await syncPendingReminders();
    expect(h.cancel).toHaveBeenCalledTimes(1);
    expect(h.send).not.toHaveBeenCalled();
    expect(a.reminder_key).toBeNull();
  });
  it("takes back a reminder sent off while the appointment was being cancelled", async () => {
    const a = appt(100);
    h.send.mockImplementation(async () => {
      a.status = "cancelled";
      return { sent: false, reason: "scheduled" };
    });
    await syncReminder("a1");
    expect(h.cancel).toHaveBeenCalledWith(newKey(a));
    expect(a.reminder_key).toBeNull();
  });
});
