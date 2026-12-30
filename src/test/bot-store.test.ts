import { beforeEach, describe, expect, it } from "vitest";
import { KEEP_MS, loadChat, saveChat } from "@/lib/bot-store";

const chat = { at: 1_000_000, user: null, lines: [{ text: "היי" }], memory: {} };

describe("saved conversation", () => {
  beforeEach(() => localStorage.clear());
  it("comes back within a quarter of an hour", () => {
    saveChat(chat);
    expect(loadChat(null, chat.at + KEEP_MS - 1)?.lines).toEqual(chat.lines);
  });
  it("is deleted after a quarter of an hour", () => {
    saveChat(chat);
    expect(loadChat(null, chat.at + KEEP_MS)).toBeNull();
    expect(loadChat(null, chat.at)).toBeNull();
  });
  it("is not shown to another account", () => {
    saveChat({ ...chat, user: "a" });
    expect(loadChat(null, chat.at)).toBeNull();
  });
});
