import { describe, expect, it } from "vitest";
import { reminderPlan } from "@/lib/reminder-plan";

const now = Date.parse("2027-01-01T08:00:00Z");
const base = {
  id: "a1",
  service_id: "s1",
  customer_email: "c@example.com",
  start_time: "2027-01-05T10:00:00Z",
  status: "confirmed",
};

describe("appointment reminder", () => {
  it("is sent exactly 24 hours before the appointment", () => {
    expect(reminderPlan(base, now)?.sendAt).toBe(Date.parse("2027-01-04T10:00:00Z"));
  });
  it("is not sent for a cancelled appointment", () => {
    expect(reminderPlan({ ...base, status: "cancelled" }, now)).toBeNull();
  });
  it("is not sent without an email address", () => {
    expect(reminderPlan({ ...base, customer_email: null }, now)).toBeNull();
  });
  it("is not sent when the appointment is less than 24 hours away", () => {
    expect(reminderPlan({ ...base, start_time: "2027-01-02T07:00:00Z" }, now)).toBeNull();
  });
  it("gets a new key when the appointment is moved, so the old reminder is replaced", () => {
    expect(reminderPlan({ ...base, start_time: "2027-01-06T10:00:00Z" }, now)?.key).not.toBe(
      reminderPlan(base, now)?.key,
    );
  });
});
