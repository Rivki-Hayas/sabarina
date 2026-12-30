import { Link, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ThumbUp, WinkFace } from "@/components/bot-face";
import { WazeIcon } from "@/components/waze-icon";
import { cactus } from "@/components/clinic";
import { Logo } from "@/components/logo";
import { useAuth } from "@/hooks/use-auth";
import { useClinic } from "@/hooks/use-clinic";
import { botAiEnabled, understand } from "@/lib/bot-ai.functions";
import { forgetChat, KEEP_MS, loadChat, saveChat } from "@/lib/bot-store";
import { supabase } from "@/integrations/supabase/client";
import {
  BOOKED_EVENT,
  reply,
  splitReply,
  startChips,
  type BotLink,
  type BotMemory,
  type BotReply,
} from "@/lib/bot";
import { hoursQuery, productsQuery, servicesQuery } from "@/lib/queries";
import { addDays, dayGreeting, fmtTime, todayIl } from "@/lib/time";

type Line = {
  id: number;
  mine: boolean;
  time: string;
  read?: boolean;
  liked?: boolean;
  face?: boolean;
} & Pick<BotReply, "text" | "links" | "chips">;
// Short pauses, so reading and typing can be seen as in a messaging app.
const READ_MS = 350;
const TYPING_MS = 900;
// A longer answer takes a little longer to "type".
const typingTime = (text: string) => Math.min(1700, 500 + text.length * 7);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The floating assistant at the side of the site. A conversation is kept for a quarter of an hour. */
export function SabarinaBot() {
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const memory = useRef<BotMemory>({});
  const nextId = useRef(0);
  const greeted = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const qc = useQueryClient();
  const clinic = useClinic();
  const { user, ready } = useAuth();
  const userId = user?.id ?? null;
  // When the last message was, and whether the saved conversation was already looked for.
  const lastAt = useRef(0);
  const restored = useRef<string | null | undefined>(undefined);
  const href = useRouterState({ select: (s) => s.location.href });
  const aiOn = useRef(false);
  const [aiNote, setAiNote] = useState(false);
  useEffect(() => {
    if (!open || aiOn.current) return;
    botAiEnabled()
      .then((on) => {
        aiOn.current = on;
        setAiNote(on);
      })
      .catch(() => {});
  }, [open]);

  const add = (line: Omit<Line, "id" | "time">) => {
    const id = nextId.current++;
    lastAt.current = Date.now();
    setLines((all) => [...all, { id, time: fmtTime(Date.now()), ...line }]);
  };
  const reset = () => {
    forgetChat();
    memory.current = {};
    greeted.current = false;
    lastAt.current = 0;
    setLines([]);
  };
  const stale = () => !!lastAt.current && Date.now() - lastAt.current >= KEEP_MS;
  async function start() {
    setOpen(true);
    if (stale()) reset();
    if (greeted.current) return;
    greeted.current = true;
    const name = String(user?.user_metadata["display_name"] ?? "")
      .trim()
      .split(/\s+/)[0]!;
    // An account named after its role (the manager) is not greeted by that word.
    const known = /^(מנהלת?|admin)$/i.test(name) ? "" : name;
    const hello = [
      `היי${known ? ` ${known}` : ""}, ${dayGreeting()}!`,
      "אני SABARINA, העוזרת הדיגיטלית של הקליניקה. כיף שבאת!",
      "אפשר לשאול אותי על תורים, טיפולים, מחירים ושעות. איך אפשר לעזור היום?",
    ];
    // Busy until the last one arrives, so nothing typed meanwhile lands between them.
    setBusy(true);
    for (const [i, text] of hello.entries()) {
      await wait(i ? typingTime(text) : TYPING_MS);
      add({ mine: false, text, ...(i === hello.length - 1 ? { chips: startChips } : {}) });
    }
    setBusy(false);
  }
  useEffect(() => {
    if (!ready) return;
    const before = restored.current;
    if (before === userId) return;
    restored.current = userId;
    // Signing in or out in the middle of a visit starts a new conversation.
    if (before !== undefined) {
      reset();
      setOpen(false);
      return;
    }
    const saved = loadChat<Line>(userId);
    if (!saved?.lines.length) return;
    memory.current = saved.memory as BotMemory;
    nextId.current = Math.max(...saved.lines.map((l) => l.id)) + 1;
    lastAt.current = saved.at;
    greeted.current = true;
    setLines(saved.lines);
  }, [ready, userId]);
  useEffect(() => {
    if (lines.length && !busy && restored.current !== undefined)
      saveChat({ at: lastAt.current, user: restored.current, lines, memory: memory.current });
  }, [lines, busy]);
  // A window left open starts over too, once the quarter of an hour has passed.
  useEffect(() => {
    if (!lines.length || busy) return;
    const left = lastAt.current + KEEP_MS - Date.now();
    const timer = setTimeout(
      () => {
        reset();
        setOpen(false);
      },
      Math.max(0, left),
    );
    return () => clearTimeout(timer);
  }, [lines, busy]);
  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };
  useEffect(() => {
    // Congratulate on a saved appointment, if the assistant was part of this visit.
    const booked = () => {
      if (greeted.current)
        add({ mine: false, face: true, text: "איזה כיף, התור נקבע! מחכה לך בקליניקה." });
    };
    window.addEventListener(BOOKED_EVENT, booked);
    return () => window.removeEventListener(BOOKED_EVENT, booked);
  }, []);
  useEffect(() => {
    // Only with a mouse: on a phone the keyboard would cover the greeting.
    if (open && window.matchMedia("(pointer: fine)").matches) input.current?.focus();
  }, [open]);
  useEffect(() => {
    const el = log.current;
    if (!el) return;
    // After a question, keep it at the top so the answer is read from its first line.
    const asked = [...el.querySelectorAll<HTMLElement>(".bot-line.mine")].at(-1);
    el.scrollTop = asked ? asked.offsetTop - 12 : el.scrollHeight;
  }, [lines, busy, open]);
  // On a phone the window covers the page, so it steps aside once a page is opened from it.
  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) setOpen(false);
  }, [href]);

  async function load() {
    const now = Date.now();
    const today = todayIl(now);
    const [services, hours, products, taken] = await Promise.all([
      qc.fetchQuery(servicesQuery),
      qc.fetchQuery(hoursQuery),
      qc.fetchQuery(productsQuery).catch(() => []),
      qc
        .fetchQuery({
          queryKey: ["busy", today],
          staleTime: 20_000,
          queryFn: async () => {
            const { data, error } = await supabase.rpc("get_busy_range", {
              from_date: today,
              to_date: addDays(today, 61),
            });
            if (error) throw error;
            return data.map((b) => ({
              start: Date.parse(b.slot_start),
              end: Date.parse(b.slot_end),
            }));
          },
        })
        .catch(() => null),
    ]);
    return { services, hours, products, busy: taken, clinic, now };
  }

  async function ask(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    if (stale()) {
      reset();
      void start();
      return;
    }
    setDraft("");
    add({ mine: true, text: message });
    setBusy(true);
    const read = () =>
      setLines((all) => all.map((l) => (l.mine && !l.read ? { ...l, read: true } : l)));
    try {
      const data = load();
      data.catch(() => {}); // handled by the await below
      await wait(READ_MS);
      read();
      const known = await data;
      let answer = reply(message, known, memory.current);
      // Only what the rules did not understand is sent out, and only to find which question was meant.
      if (answer.unknown && aiOn.current) {
        const meant = await understand({ data: { message } }).catch(() => null);
        const better = meant ? reply(meant, known, memory.current) : null;
        if (better && !better.unknown) answer = better;
      }
      memory.current = answer.memory;
      if (answer.like)
        setLines((all) => {
          const last = all.map((l) => l.mine).lastIndexOf(true);
          return all.map((l, i) => (i === last ? { ...l, liked: true } : l));
        });
      const parts = splitReply(answer.text);
      for (const [i, part] of parts.entries()) {
        await wait(typingTime(part));
        // The buttons come with the last message.
        add(
          i < parts.length - 1
            ? { mine: false, text: part }
            : { mine: false, ...answer, text: part },
        );
      }
    } catch (e) {
      console.error(e);
      read();
      add({
        mine: false,
        text: "לא הצלחתי לטעון את המידע כרגע. אפשר לנסות שוב בעוד רגע, או להתקשר לקליניקה.",
        links: [{ label: "חיוג לקליניקה", href: `tel:${clinic.phone}` }],
      });
    } finally {
      setBusy(false);
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void ask(draft);
  };

  const link = (l: BotLink) =>
    "href" in l ? (
      <a
        key={l.label}
        className="bot-link"
        href={l.href}
        {...(l.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        {l.href.startsWith("https://waze.com/") && <WazeIcon size={16} />}
        {l.label}
      </a>
    ) : (
      <Link
        key={l.label}
        className="bot-link"
        to={l.to}
        // The window would cover the booking page: close it, the conversation is kept.
        {...(l.to === "/booking" ? { onClick: () => setOpen(false) } : {})}
        search={"search" in l ? l.search : {}}
        {...("hash" in l ? { hash: l.hash } : {})}
      >
        {l.label}
      </Link>
    );

  return (
    <div className="bot">
      {open && (
        <section
          className="bot-panel"
          role="dialog"
          aria-label="שיחה עם SABARINA"
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
        >
          <header className="bot-head">
            <span className="bot-title">
              {/* The name as the logo draws it: the letters only, without the tagline under them. */}
              <span className="bot-name">
                <Logo part="name" label="SABARINA" />
              </span>
              <small>{busy ? "מקלידה…" : "מחוברת"}</small>
            </span>
            <button type="button" className="bot-close" aria-label="סגירת השיחה" onClick={close}>
              סגירה
            </button>
          </header>
          <div className="bot-stripe" aria-hidden="true">
            <span />
          </div>
          <div className="bot-log" ref={log} aria-live="polite">
            {lines.map((l, i) => (
              <div key={l.id} className={`bot-line ${l.mine ? "mine" : ""}`}>
                <p className={l.liked ? "liked" : undefined}>
                  {l.text}
                  {l.face && <WinkFace />}
                  {l.liked && <ThumbUp />}
                  <span className="bot-meta">
                    <bdi>{l.time}</bdi>
                    {l.mine && (
                      <span className={l.read ? "read" : ""}>{l.read ? "נקרא" : "נשלח"}</span>
                    )}
                  </span>
                </p>
                {l.links && <div className="bot-links">{l.links.map(link)}</div>}
                {l.chips && i === lines.length - 1 && (
                  <div className="bot-chips">
                    {l.chips.map((c) => (
                      <button key={c} type="button" onClick={() => void ask(c)}>
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="bot-typing" role="status" aria-label="SABARINA כותבת">
                <span />
                <span />
                <span />
              </div>
            )}
          </div>
          {aiNote && (
            <p className="bot-note">
              שאלה שלא אבין עשויה להישלח לשירות Google כדי להבין אותה. נא לא לכתוב פרטים אישיים או
              רפואיים.
            </p>
          )}
          <form className="bot-form" onSubmit={submit}>
            <input
              ref={input}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="אני רוצה לקבוע תור"
              aria-label="ההודעה שלך"
              maxLength={200}
              enterKeyHint="send"
            />
            <button type="submit" disabled={!draft.trim() || busy}>
              שליחה
            </button>
          </form>
        </section>
      )}
      <button
        ref={toggle}
        type="button"
        className={`bot-toggle ${open ? "is-open" : ""}`}
        aria-expanded={open}
        aria-label={open ? "סגירת השיחה" : "שאלות? SABARINA כאן"}
        onClick={() => (open ? close() : void start())}
      >
        <img src={cactus.url} alt="" width="60" height="63" />
        <span aria-hidden="true">היי!</span>
      </button>
    </div>
  );
}
