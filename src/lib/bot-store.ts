// The conversation with the assistant survives a reload for a quarter of an hour, then a new one starts.
export const KEEP_MS = 15 * 60_000;
const KEY = "sabarina-chat";

export type Saved<L> = {
  at: number;
  /** Whose conversation it is, so it is never shown after signing out or to another account. */
  user: string | null;
  lines: L[];
  memory: unknown;
};

export function saveChat<L>(chat: Saved<L>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(chat));
  } catch {
    // Private browsing or full storage: the conversation just is not kept.
  }
}

export function forgetChat() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
}

/** The saved conversation, if it is recent enough and belongs to this visitor; otherwise it is deleted. */
export function loadChat<L>(user: string | null, now = Date.now()): Saved<L> | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const chat = JSON.parse(raw) as Saved<L>;
    if (now - chat.at < KEEP_MS && chat.user === user && Array.isArray(chat.lines)) return chat;
  } catch {
    // Unreadable: start over.
  }
  forgetChat();
  return null;
}
