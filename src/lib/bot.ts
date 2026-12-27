// The site assistant "SABARINA": fixed rules over the information the site already shows.
// No AI service and nothing leaves the browser. It never invents: what the site does not say, it says it does not know.
import { isLaser, laserInstructions } from "./clinic-config";
import type { ClinicDetails, Product, Service } from "./clinic.functions";
import { weeklyHours } from "./opening-hours";
import {
  addDays,
  dayNames,
  dayOfWeek,
  fmtDay,
  fmtPrice,
  fmtTime,
  slotsFor,
  todayIl,
  windowsFor,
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
  | { label: string; to: "/account" };
type Part = "morning" | "noon" | "afternoon" | "evening";
type Wish = { date?: string; weekday?: number; part?: Part };
/** What the conversation remembers between messages. */
export type BotMemory = { serviceId?: string; waitingForService?: Wish };
export type BotReply = {
  text: string;
  links?: BotLink[];
  chips?: string[];
  memory: BotMemory;
};

export const startChips = ["מתי תור?", "אילו טיפולים יש?", "שעות פתיחה", "איפה הקליניקה?"];

const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u0591-\u05c7]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Words that do not tell one treatment or product from another. */
const COMMON = new Set(["טיפול", "טיפולי", "טיפולים", "עם", "של", "את", "או", "מוצר", "קרם"]);
const PREFIX = /^[והבלמשכ]/;
/** The word itself and what is left after one or two Hebrew prefix letters. */
function forms(word: string) {
  const out = [word];
  let w = word;
  for (let i = 0; i < 2 && w.length > 2 && PREFIX.test(w); i++) out.push((w = w.slice(1)));
  return out;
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
  }
  if (/בוקר/.test(t) && !/בוקר (טוב|אור)/.test(t)) wish.part = "morning";
  else if (/אחה צ|אחהצ|אחר ה?צהריים/.test(t)) wish.part = "afternoon";
  else if (/צהריים/.test(t) && !/צהריים טובים/.test(t)) wish.part = "noon";
  else if (/(^| )(ב|ל)?ערב( |$)/.test(t) && !/ערב טוב/.test(t)) wish.part = "evening";
  return wish;
}

function findSlot(
  data: BotData,
  duration: number,
  wish: Wish,
): { date: string; slot: Slot } | null {
  const today = todayIl(data.now);
  for (let i = 0; i <= 60; i++) {
    const date = addDays(today, i);
    if (wish.date && date !== wish.date) continue;
    if (wish.weekday !== undefined && dayOfWeek(date) !== wish.weekday) continue;
    const { hours, special, closed } = data.hours;
    const slot = slotsFor(
      date,
      duration,
      windowsFor(date, hours, special, closed),
      data.busy ?? [],
      data.now,
    ).find((s) => !wish.part || inPart(s.minutes, wish.part));
    if (slot) return { date, slot };
  }
  return null;
}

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
): Omit<BotReply, "memory"> & { memory: BotMemory } {
  const next: BotMemory = { ...memory, serviceId: service.id };
  delete next.waitingForService;
  if (isLaser(service.name))
    return {
      text: "בלייזר אורך התור תלוי באזורים שבוחרים. אפתח לך את בחירת האזורים (צריך להיות מחוברת לחשבון), ואז תסומן לך השעה הפנויה הקרובה.",
      links: [
        { label: "לבחירת אזורים ושעה", to: "/booking", search: { a: service.id, at: "next" } },
      ],
      memory: next,
    };
  const duration = service.duration_minutes ?? 0;
  if (!data.busy || !duration)
    return {
      text: "לא הצלחתי לבדוק כרגע את השעות הפנויות. אפשר לראות אותן בעמוד קביעת התור.",
      links: [{ label: "לקביעת תור", to: "/booking", search: { service: service.id, step: 2 } }],
      memory: next,
    };
  let found = findSlot(data, duration, wish);
  let lead = "התור הפנוי הקרוב";
  const asked = wish.date !== undefined || wish.weekday !== undefined || wish.part !== undefined;
  if (!found && asked) {
    found = findSlot(data, duration, {});
    lead = "לא מצאתי שעה פנויה במועד שביקשת. הקרוב ביותר שיש";
  } else if (asked && wish.part) lead = `התור הפנוי הקרוב ${PART_TEXT[wish.part]}`;
  if (!found)
    return {
      text: `כרגע אין תורים פנויים ל${service.name} ב-60 הימים הקרובים. כדאי לדבר עם הקליניקה.`,
      links: contactLinks(data.clinic),
      memory: next,
    };
  return {
    text: `${lead} ל${service.name}:\n${fmtDay(found.date)}, בשעה ${fmtTime(found.slot.iso)}.\nאפתח לך את העמוד עם השעה מסומנת. התור נקבע רק אחרי שתאשרי.`,
    links: [
      {
        label: "לפתוח עם השעה הזו",
        to: "/booking",
        search: { service: service.id, step: 2, at: found.slot.iso },
      },
    ],
    memory: next,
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

export function reply(message: string, data: BotData, memory: BotMemory = {}): BotReply {
  const t = clean(message);
  const has = (re: RegExp) => re.test(t);
  const services = data.services.filter((s) => s.is_active);
  const found = matchByName(message, services);
  const keep: BotMemory = memory.serviceId ? { serviceId: memory.serviceId } : {};
  const named = found.length === 1 ? found[0]! : null;
  const service = named ?? services.find((s) => s.id === memory.serviceId) ?? null;
  const say = (
    text: string,
    extra: Partial<Pick<BotReply, "links" | "chips">> = {},
    about: Service | null = named,
  ): BotReply => ({ text, ...extra, memory: about ? { serviceId: about.id } : keep });
  const unknown = () =>
    say("על זה אין לי מידע באתר, ואני לא רוצה לנחש. הכי טוב לשאול ישירות בקליניקה.", {
      links: contactLinks(data.clinic),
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
      "בשאלות רפואיות או של התאמה אישית אני לא יכולה לייעץ. כדאי לפנות לרופא ולדבר ישירות עם הקליניקה לפני הטיפול.",
      { links: contactLinks(data.clinic) },
    );

  if (has(/בטל|ביטול|לבטל|לשנות|להזיז|לדחות|שינוי תור|התורים שלי|התור שלי/))
    return say(
      "אפשר לבטל תור עד 24 שעות לפניו, דרך הקישור שבמייל האישור או בעמוד החשבון שלך, ואז לקבוע מועד חדש. פחות מ-24 שעות לפני התור, צרי קשר עם הקליניקה.",
      {
        links: [{ label: "לתורים שלי", to: "/account" }, ...contactLinks(data.clinic).slice(0, 2)],
      },
    );

  const wish = parseWish(message, data.now);
  // The answer to "for which treatment?"
  if (memory.waitingForService && named && !has(/כמה|מחיר|עולה/))
    return slotReply(named, { ...memory.waitingForService, ...wish }, data, keep);

  if (has(/כמה זמן|משך|אורך|לוקח|נמשך|דקות/)) {
    if (!service) return which("על איזה טיפול את שואלת?");
    if (isLaser(service.name))
      return say("בלייזר אורך התור תלוי באזורים שבוחרים, והוא מוצג בקביעת התור.", {}, service);
    return service.duration_minutes
      ? say(`${service.name}: ${service.duration_minutes} דקות.`, {}, service)
      : unknown();
  }

  const productHits = matchByName(message, data.products);
  if (has(/מחיר|עולה|עולים|עלות|תשלום|כמה זה|^כמה /)) {
    if (!found.length && productHits.length)
      return say(productHits.map((p) => `${p.name}: ${fmtPrice(p.price)}`).join("\n"), {
        links: [{ label: "למוצרים המומלצים", to: "/", hash: "products" }],
      });
    const list = found.length ? found : service ? [service] : services;
    const priced = list.filter((s) => s.price);
    if (!priced.length) return unknown();
    return say(priced.map((s) => `${s.name}: ${fmtPrice(s.price!)}`).join("\n"), {}, service);
  }

  if (has(/לייזר/) && has(/הנחיות|הוראות|להתכונן|הכנה|לפני|אחרי/) && !has(/תור/))
    return say(
      `לפני ואחרי טיפול לייזר:\n${laserInstructions.map((x) => `• ${x}`).join("\n")}`,
      {},
      service,
    );

  const section = has(/להתכונן|הכנה|מתכוננ|לפני הטיפול/)
    ? (["preparation", "הכנה"] as const)
    : has(/אחרי הטיפול|לאחר הטיפול|אחרי טיפול|לאחר טיפול/)
      ? (["aftercare", "אחרי הטיפול"] as const)
      : has(/מתאים/) && !has(/שעה|תור|מועד/)
        ? (["suitable_for", "למי זה מתאים"] as const)
        : null;
  if (section) {
    if (!service) return which("על איזה טיפול את שואלת?");
    const value = service[section[0]]?.trim();
    if (value) return say(`${service.name}, ${section[1]}:\n${value}`, {}, service);
    if (isLaser(service.name) && section[0] !== "suitable_for")
      return say(laserInstructions.map((x) => `• ${x}`).join("\n"), {}, service);
    return unknown();
  }

  if (has(/שעות (ה)?(פתיחה|פעילות|עבודה)|^שעות$|פתוח|סגור|עד איזה שעה|מאיזה שעה|עובד/)) {
    const lines = weeklyHours(data.hours.hours).map((l) => `${l.days}: ${l.hours}`);
    return say(
      `שעות הפעילות:\n${lines.join("\n")}\nבחגים השעות משתנות. בקביעת תור מופיעים רק מועדים פתוחים.`,
      { chips: ["מתי תור?"] },
    );
  }

  if (has(/איפה|כתובת|מיקום|להגיע|ניווט|נמצא(ת)? הקליניקה|איך מגיעים/))
    return data.clinic.address
      ? say(`הכתובת: ${data.clinic.address}`, {
          links: [
            {
              label: "ניווט",
              href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(data.clinic.address)}`,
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

  if (has(/מוצר|למכירה|מוכרת|מוכרים|קונים|לקנות/) || (!found.length && productHits.length)) {
    if (productHits.length && productHits.length <= 3)
      return say(
        productHits
          .map((p) =>
            [`${p.name}: ${fmtPrice(p.price)}`, p.description?.trim()].filter(Boolean).join("\n"),
          )
          .join("\n\n"),
        { links: [{ label: "למוצרים המומלצים", to: "/", hash: "products" }] },
      );
    return data.products.length
      ? say(
          `יש בקליניקה:\n${data.products
            .slice(0, 8)
            .map((p) => `• ${p.name}: ${fmtPrice(p.price)}`)
            .join("\n")}`,
          { links: [{ label: "למוצרים המומלצים", to: "/", hash: "products" }] },
        )
      : say("רשימת המוצרים תתעדכן באתר בקרוב.");
  }

  if (has(/(^| )(ל)?תור(ים)?( |$)|פנוי|לקבוע|קביעת|מועד|מתי אפשר|יש מקום|יש שעה|להזמין/)) {
    if (!services.length)
      return say("קביעת תורים אונליין תיפתח בקרוב. בינתיים אפשר לדבר עם הקליניקה.", {
        links: contactLinks(data.clinic),
      });
    // A treatment spoken about a moment ago counts, unless this message names others.
    const chosen =
      named ?? (found.length ? null : service) ?? (services.length === 1 ? services[0]! : null);
    return chosen ? slotReply(chosen, wish, data, keep) : which("בשמחה. לאיזה טיפול?", wish);
  }

  if (has(/להירשם|הרשמה|חשבון/))
    return say(
      "אפשר לקבוע תור כאורחת, בלי הרשמה (חוץ מלייזר). עם חשבון אפשר גם לראות את התורים ולבטל לבד.",
      { links: [{ label: "לחשבון שלי", to: "/account" }] },
    );

  if (found.length === 1) {
    const s = found[0]!;
    return say([serviceLine(s), s.description?.trim()].filter(Boolean).join("\n"), {
      links: [{ label: "לכל הפרטים", to: "/treatments", search: { t: s.id } }],
      chips: ["מתי תור?"],
    });
  }
  if (found.length > 1) return which("יש כמה טיפולים כאלה. על איזה מהם?");

  if (has(/טיפול|מה יש|מה עושים|שירות/))
    return services.length
      ? say(`הטיפולים בקליניקה:\n${services.map((s) => `• ${serviceLine(s)}`).join("\n")}`, {
          links: [{ label: "לעמוד הטיפולים", to: "/treatments", search: {} }],
          chips: ["מתי תור?"],
        })
      : say("רשימת הטיפולים תתעדכן באתר בקרוב.");

  if (has(/תודה|תודות|מעולה|אחלה/)) return say("בשמחה רבה! אני כאן אם תרצי עוד משהו.");
  if (has(/להתראות|ביי|יום טוב|לילה טוב/)) return say("להתראות, נשמח לראות אותך.");
  if (has(/היי|הי|שלום|בוקר טוב|צהריים טובים|ערב טוב|מה נשמע|מה שלומך/))
    return say("היי, נעים מאוד! איך אפשר לעזור היום?", { chips: startChips });

  return unknown();
}
