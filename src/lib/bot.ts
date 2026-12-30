// The site assistant "SABARINA": fixed rules over the information the site already shows.
// The rules run in the browser (bot-ai.ts may help understand free wording). It never invents: what the site does not say, it says it does not know.
import { explain, subjectOf, type Subject } from "./bot-knowledge";
import { isLaser, laserInstructions } from "./clinic-config";
import type { ClinicDetails, Product, Service } from "./clinic.functions";
import { weeklyHours } from "./opening-hours";
import { wazeLink } from "./waze";
import {
  addDays,
  dayNames,
  dayOfWeek,
  fmtDay,
  fmtMin,
  fmtPrice,
  fmtTime,
  slotsFor,
  todayIl,
  windowsFor,
  zonedToUtc,
  type Busy,
  type ClosedRow,
  type HoursRow,
  type Slot,
  type SpecialRow,
} from "./time";

export type BotData = {
  services: Service[];
  products: Product[];
  hours: { hours: HoursRow[]; special: SpecialRow[]; closed: ClosedRow[] };
  clinic: ClinicDetails & { phone: string };
  /** Taken times only; null when they could not be read. */
  busy: Busy[] | null;
  now: number;
};
export type BotLink =
  | { label: string; href: string }
  | {
      label: string;
      to: "/booking";
      search: { service?: string; step?: 2; a?: string; at?: string };
    }
  | { label: string; to: "/treatments"; search: { t?: string } }
  | { label: string; to: "/"; hash: "products" }
  | { label: string; to: "/info"; hash: "laser" }
  | { label: string; to: "/account" };
type Part = "morning" | "noon" | "afternoon" | "evening";
type Wish = {
  date?: string;
  weekday?: number;
  part?: Part;
  /** A range of dates, such as "next week". */
  from?: string;
  to?: string;
  /** Minutes from midnight: a time asked for, or the earliest and latest that suit. */
  at?: number;
  min?: number;
  max?: number;
};
const hasWish = (w: Wish) => Object.values(w).some((v) => v !== undefined);
/** The times last suggested, so "later", "another day" or "yes" make sense afterwards. */
type Offer = { serviceId: string; wish: Wish; times: string[]; links: BotLink[] };
/** What the conversation remembers between messages. */
export type BotMemory = {
  /** The treatment last talked about, so a follow-up question is understood. */
  subject?: Subject;
  serviceId?: string;
  /** What was just asked, so "and the face?" is understood. */
  topic?: "price" | "duration";
  waitingForService?: Wish;
  offer?: Offer;
  turn?: number;
};
/** Fired by the booking page once an appointment is saved. */
export const BOOKED_EVENT = "sabarina:booked";
export type BotReply = {
  text: string;
  /** The visitor's message gets a thumbs-up: a thank-you, or a choice made. */
  like?: boolean;
  links?: BotLink[];
  chips?: string[];
  /** The rules did not understand the message. */
  unknown?: boolean;
  memory: BotMemory;
};

const BOOK_CHIP = "אני רוצה לקבוע תור";
export const startChips = [BOOK_CHIP, "אילו טיפולים יש?", "שעות פתיחה", "איפה הקליניקה?"];

const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u0591-\u05c7]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Words that do not tell one treatment or product from another. */
const COMMON = new Set(["טיפול", "טיפולי", "טיפולים", "עם", "של", "את", "או", "מוצר", "קרם"]);
/** Said with every answer about products: the site only shows them. */
const SOLD_HERE = "המוצרים נמכרים בקליניקה בלבד, ואי אפשר להזמין אותם דרך האתר.";
const PREFIX = /^[והבלמשכ]/;
/** The word itself and what is left after one or two Hebrew prefix letters. */
function forms(word: string) {
  const out = [word];
  let w = word;
  for (let i = 0; i < 2 && w.length > 2 && PREFIX.test(w); i++) out.push((w = w.slice(1)));
  return out;
}

/** Words worth recognising also when they are misspelled. */
const KNOWN = (
  "מחיר מחירים כתובת טלפון שעות פתיחה פתוחה פתוחים לקבוע קביעת טיפול טיפולי טיפולים " +
  "מוצר מוצרים לייזר שעווה גבות צהריים ביטול לבטל להתכונן וואטסאפ מחרתיים"
).split(" ");
const VARIANTS: Record<string, string> = {
  לזר: "לייזר",
  שאווה: "שעווה",
  גבת: "גבות",
  גבה: "גבות",
};
const squash = (w: string) => w.replace(/ו+/g, "ו").replace(/י+/g, "י");
/** At most one letter missing, added or replaced. */
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const skipA = a.length >= b.length ? 1 : 0;
  const skipB = b.length >= a.length ? 1 : 0;
  return a.slice(i + skipA) === b.slice(i + skipB);
}
/** Forgives small slips: the message with misspelled known words put right. */
export function correct(message: string, names: string[] = []) {
  const vocab = [...new Set([...KNOWN, ...names.flatMap((n) => clean(n).split(" "))])];
  const known = new Set(vocab);
  const fix = (word: string) => {
    const bodies = forms(word);
    if (bodies.some((b) => known.has(b))) return word;
    for (const body of bodies) {
      const head = word.slice(0, word.length - body.length);
      const right =
        VARIANTS[body] ??
        vocab.find((v) => v.length > 2 && squash(v) === squash(body)) ??
        (body.length >= 5 ? vocab.find((v) => v.length >= 5 && near(body, v)) : undefined);
      if (right) return head + right;
    }
    return word;
  };
  return clean(message).split(" ").map(fix).join(" ");
}

/** A long answer is sent as two shorter messages, the way people write. */
export function splitReply(text: string): string[] {
  const at = (i: number, skip: number) => [text.slice(0, i).trim(), text.slice(i + skip).trim()];
  const paragraph = text.indexOf("\n\n");
  if (paragraph > 0) return at(paragraph, 2);
  if (text.length <= 90) return [text];
  const line = text.lastIndexOf("\n");
  if (line > 0) {
    // A list stays whole; only a closing sentence after it moves on.
    const list = text.slice(0, text.indexOf("\n")).endsWith(":");
    const last = text.slice(line + 1);
    return list && (last.startsWith("•") || !last.endsWith(".")) ? [text] : at(line, 1);
  }
  const ends = [...text.matchAll(/[.!?] /g)].map((m) => m.index + 1);
  const middle = text.length / 2;
  const cut = ends.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
  return cut ? at(cut, 1) : [text];
}

/** The items whose names share the most words with the message. */
export function matchByName<T extends { name: string }>(text: string, items: T[]): T[] {
  const said = new Set(clean(text).split(" ").flatMap(forms));
  const scored = items.map((item) => {
    const words = clean(item.name)
      .split(" ")
      .filter((w) => w.length > 1);
    const telling = words.filter((w) => !COMMON.has(w));
    const hits = (telling.length ? telling : words).filter((w) =>
      forms(w).some((f) => said.has(f)),
    ).length;
    return { item, hits, share: hits / (telling.length || words.length || 1) };
  });
  const best = Math.max(0, ...scored.map((s) => s.hits));
  if (!best) return [];
  const top = scored.filter((s) => s.hits === best);
  const share = Math.max(...top.map((s) => s.share));
  return top.filter((s) => s.share === share).map((s) => s.item);
}

const PART_TEXT: Record<Part, string> = {
  morning: "בבוקר",
  noon: "בצהריים",
  afternoon: "אחר הצהריים",
  evening: "בערב",
};
const inPart = (minutes: number, part: Part) =>
  part === "morning"
    ? minutes < 720
    : part === "noon"
      ? minutes >= 720 && minutes < 960
      : part === "afternoon"
        ? minutes >= 960
        : minutes >= 1050;

export function parseWish(text: string, now: number): Wish {
  const t = clean(text);
  const wish: Wish = {};
  if (/(^| )(ל|ב)?מחרתיים( |$)/.test(t)) wish.date = addDays(todayIl(now), 2);
  else if (/(^| )(ל|ב)?מחר( |$)/.test(t)) wish.date = addDays(todayIl(now), 1);
  else if (/(^| )(ל|ב)?היום( |$)/.test(t) && !/איך אפשר/.test(t)) wish.date = todayIl(now);
  else {
    const day = dayNames.findIndex((d) =>
      new RegExp(`(יום |ב|ל|ביום |ליום )${d}( |$)`).test(`${t} `),
    );
    if (day >= 0) wish.weekday = day;
    else if (/(^| )(ו)?(ב|ל)?(שבת|מוצ ש|מוצש|מוצאי שבת)( |$)/.test(t) && !/שבת שלום/.test(t))
      wish.weekday = 6;
  }
  if (/בוקר/.test(t) && !/בוקר (טוב|אור)/.test(t)) wish.part = "morning";
  else if (/אחה צ|אחהצ|אחר ה?צהריים/.test(t)) wish.part = "afternoon";
  else if (/צהריים/.test(t) && !/צהריים טובים/.test(t)) wish.part = "noon";
  else if (/(^| )(ב|ל)?ערב( |$)/.test(t) && !/ערב טוב/.test(t)) wish.part = "evening";

  const today = todayIl(now);
  if (/שבוע הבא/.test(t)) {
    wish.from = addDays(today, 7 - dayOfWeek(today));
    wish.to = addDays(wish.from, 6);
  } else if (/בעוד שבוע/.test(t)) wish.from = addDays(today, 7);
  else if (/(^| )(ל|ב)?השבוע( |$)/.test(t)) wish.to = addDays(today, 6 - dayOfWeek(today));

  // Numbers are read from the message as written, with its dots and colons.
  const dated = text.match(/(?<![\d:])(\d{1,2})[./](\d{1,2})(?!\d)/);
  if (dated) {
    const day = Number(dated[1]);
    const month = Number(dated[2]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      const iso = (year: number) =>
        new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);
      const year = Number(today.slice(0, 4));
      wish.date = iso(year) < today ? iso(year + 1) : iso(year);
    }
  }
  const timed =
    text.match(/(?:^|\s)(בשעה |אחרי |לפני |עד |ב-)(?:השעה )?(\d{1,2})(?::(\d{2}))?(?![\d./])/) ??
    text.match(/(?:^|\s)()(\d{1,2}):(\d{2})/);
  if (timed) {
    let hour = Number(timed[2]);
    // "At 5" in a clinic's day means the afternoon.
    if (hour >= 1 && hour <= 7) hour += 12;
    if (hour <= 23) {
      const minutes = hour * 60 + Number(timed[3] ?? 0);
      const word = timed[1]!.trim();
      if (word === "אחרי") wish.min = minutes;
      else if (word === "לפני" || word === "עד") wish.max = minutes;
      else wish.at = minutes;
    }
  }
  return wish;
}

type Found = { date: string; slot: Slot };
/** Up to three choices, the nearest first: two on the first open day if they are far apart, then the next days. */
function findSlots(data: BotData, duration: number, wish: Wish, after = 0): Found[] {
  const today = todayIl(data.now);
  const out: Found[] = [];
  for (let i = 0; i <= 60 && out.length < 3; i++) {
    const date = addDays(today, i);
    if (wish.date && date !== wish.date) continue;
    if ((wish.from && date < wish.from) || (wish.to && date > wish.to)) continue;
    if (wish.weekday !== undefined && dayOfWeek(date) !== wish.weekday) continue;
    const { hours, special, closed } = data.hours;
    const free = slotsFor(
      date,
      duration,
      windowsFor(date, hours, special, closed),
      data.busy ?? [],
      data.now,
    ).filter(
      (s) =>
        (!wish.part || inPart(s.minutes, wish.part)) &&
        (wish.min === undefined || s.minutes >= wish.min) &&
        (wish.max === undefined || s.minutes < wish.max) &&
        (wish.at === undefined || (s.minutes >= wish.at && s.minutes < wish.at + 90)) &&
        Date.parse(s.iso) > after,
    );
    const first = free[0];
    if (!first) continue;
    out.push({ date, slot: first });
    const later = out.length === 1 && free.find((s) => s.minutes >= first.minutes + 120);
    if (later) out.push({ date, slot: later });
  }
  return out;
}

/** "Today" and "tomorrow" as people say them; other days by name. */
function dayLabel(date: string, now: number) {
  const today = todayIl(now);
  return date === today ? "היום" : date === addDays(today, 1) ? "מחר" : fmtDay(date);
}
const pick = (options: string[], turn = 0) => options[turn % options.length]!;

const phoneText = (p: string) => `${p.slice(0, 3)}-${p.slice(3)}`;
function contactLinks(clinic: BotData["clinic"]): BotLink[] {
  return [
    { label: "חיוג לקליניקה", href: `tel:${clinic.phone}` },
    { label: "וואטסאפ", href: `https://wa.me/972${clinic.phone.slice(1)}` },
    ...(clinic.email ? [{ label: "מייל", href: `mailto:${clinic.email}` }] : []),
  ];
}

function slotReply(
  service: Service,
  wish: Wish,
  data: BotData,
  memory: BotMemory,
  after = 0,
): BotReply {
  const next: BotMemory = { serviceId: service.id, turn: memory.turn ?? 0 };
  if (isLaser(service.name))
    return {
      text: "איזה כיף! בלייזר אורך התור תלוי באזורים שבוחרים. אפתח לך את בחירת האזורים (צריך להיות מחוברת לחשבון), ואז תסומן לך השעה הפנויה הקרובה.",
      links: [
        { label: "לבחירת אזורים ושעה", to: "/booking", search: { a: service.id, at: "next" } },
      ],
      memory: next,
    };
  const duration = service.duration_minutes ?? 0;
  if (!data.busy || !duration)
    return {
      text: "אוי, לא הצלחתי לבדוק כרגע את השעות הפנויות. אפשר לראות אותן בעמוד קביעת התור.",
      links: [{ label: "לקביעת תור", to: "/booking", search: { service: service.id, step: 2 } }],
      memory: next,
    };
  const asked = hasWish(wish);
  let found = findSlots(data, duration, wish, after);
  let missed = false;
  if (!found.length && asked) {
    found = findSlots(data, duration, {}, after);
    missed = true;
  }
  const first = found[0];
  if (!first)
    return {
      text: after
        ? `אלה היו כל המועדים שמצאתי ל${service.name}. אפשר לדבר עם הקליניקה, אולי יתפנה משהו.`
        : `מצטערת, כרגע אין תורים פנויים ל${service.name} ב-60 הימים הקרובים. כדאי לדבר עם הקליניקה.`,
      links: contactLinks(data.clinic),
      memory: next,
    };
  const links: BotLink[] = found.map((f) => ({
    label: `${dayLabel(f.date, data.now)} ב-${fmtTime(f.slot.iso)}`,
    to: "/booking",
    search: { service: service.id, step: 2, at: f.slot.iso },
  }));
  const when = `${dayLabel(first.date, data.now)} בשעה ${fmtTime(first.slot.iso)}`;
  const part = wish.part ? ` ${PART_TEXT[wish.part]}` : "";
  const lead = missed
    ? `לא מצאתי שעה פנויה במועד שביקשת, אבל יש ל${service.name} ${when}.`
    : after
      ? `בטח, הנה עוד אפשרויות. הקרובה שבהן ${when}.`
      : `${pick(["בשמחה!", "בכיף!", "יש לי בשבילך!"], memory.turn)} התור הקרוב${part} ל${service.name} הוא ${when}.`;
  return {
    text: `${lead}\nלחצי על השעה שנוחה לך ואפתח אותה. התור נקבע רק אחרי שתאשרי.`,
    links,
    chips: ["יש מאוחר יותר?", "יום אחר"],
    memory: {
      ...next,
      offer: { serviceId: service.id, wish, times: found.map((f) => f.slot.iso), links },
    },
  };
}

function serviceLine(s: Service) {
  return [
    s.name,
    s.duration_minutes && !isLaser(s.name) ? `${s.duration_minutes} דקות` : "",
    s.price ? fmtPrice(s.price) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

const EVENT = /חתונה|מתחתנת|אירוסין|שבע ברכות|בר מצווה|בת מצווה|אירוע|שמחה במשפחה/;
export function reply(message: string, data: BotData, memory: BotMemory = {}): BotReply {
  const answer = respond(message, data, memory);
  const t = clean(message);
  const cheer = EVENT.test(t) && !/בטל|ביטול|לדחות|נדחה/.test(t) ? "מזל טוב, איזו שמחה! " : "";
  return {
    ...answer,
    text: cheer + answer.text,
    memory: { ...answer.memory, turn: (memory.turn ?? 0) + 1 },
  };
}

const PRICE = /מחירון|מחיר|עולה|עולים|עלות|תשלום|כמה זה|^כמה (?!זמן|דקות|טיפולים|פעמים)/;
const DURATION = /כמה זמן|משך|אורך|לוקח|נמשך|דקות/;
const HOURS = /שעות (ה)?(פתיחה|פעילות|עבודה)|^שעות$|פתוח|סגור|עד איזה שעה|מאיזה שעה|עובד/;
const ADDRESS = /איפה|כתובת|מיקום|איך להגיע|ניווט|נמצא(ת)? הקליניקה|איך מגיעים/;
const BOOKING = /(^| )(ו)?(ל)?תור(ים)?( |$)|פנוי|לקבוע|קביעת|מועד|מתי אפשר|יש מקום|יש שעה|להזמין/;
function hoursText(data: BotData) {
  const lines = weeklyHours(data.hours.hours).map((l) => `${l.days}: ${l.hours}`);
  return `שעות הפעילות:\n${lines.join("\n")}\nבחגים השעות משתנות. בקביעת תור מופיעים רק מועדים פתוחים.`;
}

function respond(message: string, data: BotData, memory: BotMemory): BotReply {
  const services = data.services.filter((s) => s.is_active);
  const t = correct(
    message,
    [...services, ...data.products].map((x) => x.name),
  );
  const has = (re: RegExp) => re.test(t);
  const found = matchByName(t, services);
  const { turn = 0, offer } = memory;
  // What this message is about, or else what the conversation was already about.
  const subject =
    subjectOf(t) ?? (found[0] ? subjectOf(found[0].name) : undefined) ?? memory.subject;
  const keep: BotMemory = {
    turn,
    ...(subject ? { subject } : {}),
    ...(memory.serviceId ? { serviceId: memory.serviceId } : {}),
    ...(offer ? { offer } : {}),
  };
  const named = found.length === 1 ? found[0]! : null;
  const service = named ?? services.find((s) => s.id === memory.serviceId) ?? null;
  const say = (
    text: string,
    extra: Partial<Pick<BotReply, "links" | "chips">> = {},
    about: Service | null = named,
  ): BotReply => ({
    text,
    ...extra,
    memory: about ? { ...keep, serviceId: about.id } : keep,
  });
  const unknown = (): BotReply => ({
    ...say(
      pick(
        [
          "שאלה טובה! על זה אין לי מידע באתר, ואני לא רוצה לנחש. בקליניקה ישמחו לענות לך.",
          "את זה אני עוד לא יודעת, ועדיף שלא אמציא. שווה לשאול ישירות בקליניקה.",
        ],
        turn,
      ),
      { links: contactLinks(data.clinic), chips: startChips },
    ),
    unknown: true,
  });
  const which = (question: string, wish?: Wish): BotReply => ({
    text: question,
    chips: (found.length > 1 ? found : services).map((s) => s.name),
    memory: wish ? { ...keep, waitingForService: wish } : keep,
  });

  // Health and personal suitability questions are never answered by the assistant.
  if (
    has(
      /הריון|היריון|בהריון|מניקה|הנקה|תרופ|אלרג|רפואי|רופא|מחל|סוכרת|אקנה|פצע|גירוי|דלקת|כוויה|אדמומיות|נפיחות|רוקוטן|תופעות לוואי/,
    )
  )
    return say(
      "חשוב ששאלת. בשאלות רפואיות או של התאמה אישית אני לא יכולה לייעץ, אז כדאי לפנות לרופא ולדבר ישירות עם הקליניקה לפני הטיפול.",
      { links: contactLinks(data.clinic) },
    );

  if (has(/בטל|ביטול|לבטל|לשנות|להזיז|לדחות|שינוי תור|התורים שלי|התור שלי/))
    return say(
      "אפשר לבטל תור עד 24 שעות לפניו, דרך הקישור שבמייל האישור או בעמוד החשבון שלך, ואז לקבוע מועד חדש. פחות מ-24 שעות לפני התור, צרי קשר עם הקליניקה.",
      {
        links: [{ label: "לתורים שלי", to: "/account" }, ...contactLinks(data.clinic).slice(0, 2)],
      },
    );

  // The message as written: dates and times need their dots and colons.
  const wish = parseWish(message, data.now);
  // The answer to "for which treatment?"
  if (memory.waitingForService && named && !has(/כמה|מחיר|עולה/))
    return {
      ...slotReply(named, { ...memory.waitingForService, ...wish }, data, keep),
      like: true,
    };

  // Carrying on from the times just suggested.
  if (offer && !has(/כמה|מחיר|עולה|פתוח|פתיחה|כתובת|איפה|טלפון/)) {
    const last = services.find((s) => s.id === offer.serviceId);
    if (last && (!named || named.id === last.id)) {
      const lastTime = Math.max(...offer.times.map((x) => Date.parse(x)));
      if (has(/יום אחר|תאריך אחר|ביום אחר/)) {
        const day = todayIl(lastTime);
        const endOfDay = zonedToUtc(day, 24 * 60).getTime();
        return slotReply(last, { ...(wish.part ? { part: wish.part } : {}) }, data, keep, endOfDay);
      }
      if (has(/מאוחר|עוד (אפשרויות|שעות|שעה|מועד)|יש עוד|שעה אחרת|משהו אחר|לא מתאים|לא נוח/)) {
        // "Later" than an exact time asked for means any time after what was offered.
        const again = { ...offer.wish };
        delete again.at;
        return slotReply(last, again, data, keep, lastTime);
      }
      if (has(/^(כן|בטח|סבבה|אוקי|בסדר|מושלם|מתאים|זה מתאים|יאללה)( |$)/))
        return {
          ...say("יופי! לחצי על השעה שבחרת, ואפתח לך את העמוד כשהיא מסומנת.", {
            links: offer.links,
          }),
          like: true,
        };
      if (/^לא( תודה)?$/.test(t))
        return say("בסדר גמור, בלי לחץ. אם תרצי מועד אחר, רק תגידי לי יום או שעה.", {
          chips: ["יום אחר", "שעות פתיחה"],
        });
      if (hasWish(wish) && t.split(" ").length <= 5) return slotReply(last, wish, data, keep);
    }
  }

  const durationOf = (s: Service): BotReply => {
    if (!isLaser(s.name) && !s.duration_minutes) return unknown();
    const answer = isLaser(s.name)
      ? say(
          "בלייזר אורך התור תלוי באזורים שבוחרים, והוא מוצג בקביעת התור.",
          { chips: [BOOK_CHIP] },
          s,
        )
      : say(
          `${s.name} אורך ${s.duration_minutes} דקות.`,
          { chips: ["כמה זה עולה?", BOOK_CHIP] },
          s,
        );
    return { ...answer, memory: { ...answer.memory, topic: "duration" } };
  };
  // Explanations and guidance, understood in the light of what was asked before.
  if (
    !has(PRICE) &&
    !has(BOOKING) &&
    (!has(HOURS) || has(/איך (זה )?עובד/)) &&
    !has(ADDRESS) &&
    !has(/מוצר|לקנות|מוכר/)
  ) {
    const told = explain(t, subject, services);
    if (told) {
      if (told.text === null)
        return say("על זה אין לי הנחיה באתר, ואני לא רוצה לנחש. כדאי לשאול ישירות בקליניקה.", {
          links: contactLinks(data.clinic),
          chips: told.chips,
        });
      const answer = say(told.text, { chips: [...told.chips, BOOK_CHIP] });
      // Booking next should be for the treatment just explained.
      const about = services.filter((s) => subjectOf(s.name) === told.subject);
      return {
        ...answer,
        memory: {
          ...answer.memory,
          subject: told.subject,
          ...(about.length === 1 ? { serviceId: about[0]!.id } : {}),
        },
      };
    }
  }

  const pricesOf = (list: Service[], about: Service | null): BotReply => {
    const priced = list.filter((s) => s.price);
    if (!priced.length) return unknown();
    const answer = say(
      priced.map((s) => `${s.name}: ${fmtPrice(s.price!)}`).join("\n"),
      { chips: priced.length === 1 ? [BOOK_CHIP, "כמה זמן זה לוקח?"] : [BOOK_CHIP] },
      about,
    );
    return { ...answer, memory: { ...answer.memory, topic: "price" } };
  };

  // "And the face?" asks the same thing about another treatment.
  if (memory.topic && named && /^(ו|מה עם |מה לגבי )/.test(t) && !has(PRICE) && !has(DURATION))
    if (!has(BOOKING) && !hasWish(wish))
      return memory.topic === "price" ? pricesOf([named], named) : durationOf(named);

  // Two or more questions in one message are answered together.
  const asks = [PRICE, DURATION, HOURS, ADDRESS, BOOKING].filter(has).length;
  if (asks > 1) {
    const parts: string[] = [];
    const about = found.length ? found : service ? [service] : [];
    if (has(PRICE)) {
      const priced = (about.length ? about : services).filter((s) => s.price);
      if (priced.length)
        parts.push(priced.map((s) => `${s.name}: ${fmtPrice(s.price!)}`).join("\n"));
    }
    if (has(DURATION)) {
      const timed = about.filter((s) => s.duration_minutes && !isLaser(s.name));
      if (timed.length)
        parts.push(timed.map((s) => `${s.name} אורך ${s.duration_minutes} דקות.`).join("\n"));
    }
    if (has(HOURS)) parts.push(hoursText(data));
    if (has(ADDRESS))
      parts.push(
        data.clinic.address
          ? `הכתובת: ${data.clinic.address}`
          : "הכתובת עוד לא מופיעה באתר, אפשר לקבל אותה מהקליניקה.",
      );
    const info = parts.join("\n");
    if (has(BOOKING) && services.length) {
      const chosen = named ?? (found.length ? null : service);
      const next = chosen
        ? slotReply(chosen, wish, data, keep)
        : which("ולתור, לאיזה טיפול לבדוק לך?", wish);
      return { ...next, text: info ? `${info}\n\n${next.text}` : next.text };
    }
    if (info) return say(info, { chips: [BOOK_CHIP] }, service);
  }

  if (has(DURATION)) return service ? durationOf(service) : which("על איזה טיפול את שואלת?");

  if (has(/הכי זול|הזול ביותר|הכי משתלם/)) {
    const cheapest = services.filter((s) => s.price).sort((a, b) => a.price! - b.price!)[0];
    return cheapest ? pricesOf([cheapest], cheapest) : unknown();
  }

  const productHits = matchByName(t, data.products);
  if (has(PRICE)) {
    if (!found.length && productHits.length)
      return say(
        [...productHits.map((p) => `${p.name}: ${fmtPrice(p.price)}`), SOLD_HERE].join("\n"),
        {
          links: [{ label: "למוצרים המומלצים", to: "/", hash: "products" }],
        },
      );
    // A price list was asked for: all of it, whatever was spoken about before.
    const all = has(/מחירון|כל המחירים/);
    return pricesOf(found.length ? found : service && !all ? [service] : services, service);
  }

  if (has(/לייזר/) && has(/הנחיות|הוראות|להתכונן|הכנה|לפני|אחרי/) && !has(/תור/))
    return say(
      `לפני ואחרי טיפול לייזר:\n${laserInstructions.map((x) => `• ${x}`).join("\n")}`,
      { links: [{ label: "למידע ושאלות", to: "/info", hash: "laser" }] },
      service,
    );

  const section = has(/חשוב לדעת|מידע חשוב|צריך לדעת/)
    ? (["important_info", "חשוב לדעת"] as const)
    : has(/להתכונן|הכנה|מתכוננ|לפני הטיפול/)
      ? (["preparation", "הכנה"] as const)
      : has(/אחרי הטיפול|לאחר הטיפול|אחרי טיפול|לאחר טיפול/)
        ? (["aftercare", "אחרי הטיפול"] as const)
        : has(/מתאים/) && !has(/שעה|תור|מועד/)
          ? (["suitable_for", "למי זה מתאים"] as const)
          : null;
  if (section) {
    if (!service) return which("על איזה טיפול את שואלת?");
    const value = service[section[0]]?.trim();
    if (value)
      return say(
        `${service.name}, ${section[1]}:\n${value}`,
        { chips: section[0] === "preparation" ? ["אחרי הטיפול", BOOK_CHIP] : [BOOK_CHIP] },
        service,
      );
    if (isLaser(service.name) && section[0] !== "suitable_for")
      return say(laserInstructions.map((x) => `• ${x}`).join("\n"), {}, service);
    return unknown();
  }

  if (has(HOURS)) {
    // Asked about one day: answer about that day.
    const today = todayIl(data.now);
    const day =
      wish.date ??
      (wish.weekday === undefined
        ? undefined
        : addDays(today, (wish.weekday - dayOfWeek(today) + 7) % 7));
    if (!day) return say(hoursText(data), { chips: [BOOK_CHIP, "איפה הקליניקה?"] });
    const { hours, special, closed } = data.hours;
    const open = windowsFor(day, hours, special, closed)
      .map((w) => `${fmtMin(w.start)}–${fmtMin(w.end)}`)
      .join(", ");
    const label = dayLabel(day, data.now);
    return say(open ? `${label} הקליניקה פתוחה ${open}.` : `${label} הקליניקה סגורה.`, {
      chips: [BOOK_CHIP, "שעות פתיחה"],
    });
  }

  if (has(ADDRESS))
    return data.clinic.address
      ? say(`הכתובת: ${data.clinic.address}`, {
          links: [
            {
              label: "ניווט בווייז",
              href: wazeLink(data.clinic.address),
            },
          ],
        })
      : say("הכתובת עוד לא מופיעה באתר. אפשר לקבל אותה ישירות מהקליניקה.", {
          links: contactLinks(data.clinic),
        });

  if (has(/טלפון|להתקשר|וואטסאפ|ואטסאפ|מייל|ליצור קשר|יצירת קשר|מספר/))
    return say(
      `אפשר להשיג את הקליניקה בטלפון ${phoneText(data.clinic.phone)}${data.clinic.email ? ` או במייל ${data.clinic.email}` : ""}.`,
      { links: contactLinks(data.clinic) },
    );

  if (
    has(/מוצר|למכירה|מוכרת|מוכרים|קונים|לקנות|לרכוש|רכישה|משלוח/) ||
    (!found.length && productHits.length)
  ) {
    if (productHits.length && productHits.length <= 3)
      return say(
        productHits
          .map((p) =>
            [`${p.name}: ${fmtPrice(p.price)}`, p.description?.trim()].filter(Boolean).join("\n"),
          )
          .concat(SOLD_HERE)
          .join("\n\n"),
        { links: [{ label: "למוצרים המומלצים", to: "/", hash: "products" }] },
      );
    return data.products.length
      ? say(
          `יש בקליניקה:\n${data.products
            .slice(0, 8)
            .map((p) => `• ${p.name}: ${fmtPrice(p.price)}`)
            .join("\n")}\n${SOLD_HERE}`,
          { links: [{ label: "למוצרים המומלצים", to: "/", hash: "products" }] },
        )
      : say("רשימת המוצרים תתעדכן באתר בקרוב.");
  }

  if (has(BOOKING)) {
    if (!services.length)
      return say("קביעת תורים אונליין תיפתח בקרוב. בינתיים אפשר לדבר עם הקליניקה.", {
        links: contactLinks(data.clinic),
      });
    // A treatment spoken about a moment ago counts, unless this message names others.
    const chosen =
      named ?? (found.length ? null : service) ?? (services.length === 1 ? services[0]! : null);
    return chosen
      ? slotReply(chosen, wish, data, keep)
      : which(pick(["בשמחה! לאיזה טיפול?", "בכיף! לאיזה טיפול לבדוק לך?"], turn), wish);
  }

  if (has(/להירשם|הרשמה|חשבון/))
    return say(
      "אפשר לקבוע תור כאורחת, בלי הרשמה (חוץ מלייזר). עם חשבון אפשר גם לראות את התורים ולבטל לבד.",
      { links: [{ label: "לחשבון שלי", to: "/account" }] },
    );

  // Only a day or a time: they are looking for an appointment.
  if (hasWish(wish) && services.length && !has(/תודה|להתראות|ביי|מה שלומך|מה נשמע/)) {
    const chosen = named ?? (found.length ? null : service);
    return chosen
      ? slotReply(chosen, wish, data, keep)
      : which("בשמחה! לאיזה טיפול לבדוק לך?", wish);
  }

  if (found.length === 1) {
    const s = found[0]!;
    return say([serviceLine(s), s.description?.trim()].filter(Boolean).join("\n"), {
      links: [{ label: "לכל הפרטים", to: "/treatments", search: { t: s.id } }],
      chips: ["כמה זה עולה?", "איך להתכונן?", BOOK_CHIP],
    });
  }
  if (found.length > 1) return which("יש כמה טיפולים כאלה. על איזה מהם?");

  if (has(/טיפול|מה יש|מה עושים|שירות/))
    return services.length
      ? say(`הטיפולים בקליניקה:\n${services.map((s) => `• ${serviceLine(s)}`).join("\n")}`, {
          links: [{ label: "לעמוד הטיפולים", to: "/treatments", search: {} }],
          chips: [BOOK_CHIP],
        })
      : say("רשימת הטיפולים תתעדכן באתר בקרוב.");

  if (has(/מי את|את (אמיתית|רובוט|בוט|בן ?אדם|אנושית)|איך קוראים לך|מה שמך/))
    return say(
      "אני SABARINA, העוזרת הדיגיטלית של הקליניקה. אני לא אדם אמיתי, אבל אשמח מאוד לעזור.",
      { chips: startChips },
    );
  if (has(/עזרה|תעזרי|לעזור|מה את (יכולה|יודעת)|אפשרויות|לא יודעת/))
    return say(
      "בשמחה! אני יכולה למצוא לך תור פנוי, לספר על הטיפולים והמוצרים, ולתת מחירים, שעות פתיחה וכתובת. מה יעזור לך?",
      { chips: startChips },
    );
  if (has(/לא הבנת|לא הבנתי|לא נכון|לא עונה/))
    return say("סליחה, אולי לא הבנתי נכון. אפשר לנסח שוב, או לבחור כאן:", {
      chips: startChips,
    });
  if (has(/מה שלומך|מה נשמע|מה קורה|איך את( |$)/))
    return say("ברוך ה׳, מצוין! תודה ששאלת. ומה איתך? במה אוכל לעזור?", {
      chips: startChips,
    });
  if (has(/^(ברוך השם|ברוך ה|בסדר גמור|הכל טוב|טוב ברוך)/))
    return say("שמחה לשמוע! במה אוכל לעזור?", { chips: startChips });
  if (has(/^(זהו|זה הכל|לא צריך|אין צורך)( |$)/))
    return say("בכיף! אני כאן כשתרצי. שיהיה לך יום מקסים.");
  if (has(/תודה|תודות/))
    return {
      ...say(pick(["בשמחה רבה! אני כאן אם תרצי עוד משהו.", "בכיף! שיהיה לך יום נעים."], turn)),
      like: true,
    };
  if (has(/להתראות|ביי|יום טוב|לילה טוב|שבוע טוב|שבת שלום/))
    return say("להתראות, נשמח לראות אותך!");
  if (has(/^(מעולה|אחלה|יופי|מושלם|סבבה|אוקי|בסדר)( |$)/))
    return say("שמחה לעזור! יש עוד משהו שתרצי לדעת?", { chips: startChips });
  if (has(/(^| )(היי|הי|הלו|שלום)( |$)|בוקר טוב|צהריים טובים|ערב טוב/))
    return say(pick(["היי, איזה כיף שבאת! איך אפשר לעזור?", "שלום וברכה! במה אוכל לעזור?"], turn), {
      chips: startChips,
    });
  if (has(/כואב|כאב|מכאיב/))
    return say(
      "מובן שרוצים לדעת. התחושה משתנה מאשה לאשה ואני לא רוצה להבטיח, אז שווה לשאול בקליניקה. שם יסבירו לך בדיוק מה צפוי.",
      { links: contactLinks(data.clinic), chips: [BOOK_CHIP] },
    );
  if (has(/פעם ראשונה|חוששת|מתרגשת|לחוצה|מפחדת/))
    return say(
      "לגמרי מובן, ואין שום לחץ. אפשר לקרוא בנחת על הטיפולים, ולשאול בקליניקה כל שאלה לפני שקובעים. על איזה טיפול חשבת?",
      { chips: services.map((s) => s.name) },
    );
  if (EVENT.test(t) && services.length) return which("איזה טיפול תרצי לקראת זה?", {});
  if (memory.waitingForService)
    return {
      ...which("לא בטוחה שהבנתי לאיזה טיפול התכוונת. אפשר לבחור מכאן:", memory.waitingForService),
    };

  return unknown();
}
