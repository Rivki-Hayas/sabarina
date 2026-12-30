// What the assistant can explain: short general explanations, and the guidance the site itself publishes.
// Guidance is quoted from the information page and the laser instructions, never written here.
import { laserInstructions } from "./clinic-config";
import type { Service } from "./clinic.functions";
import { faqTopics } from "./faq";

export type Subject = "laser" | "wax" | "micro" | "brows" | "face" | "moles";

const SUBJECTS: [Subject, RegExp][] = [
  ["laser", /לייזר/],
  ["micro", /מיקרו/],
  ["wax", /שעווה|אפילציה/],
  ["brows", /גבות/],
  ["moles", /שומה|שומות|נקודות? חן/],
  ["face", /פנים/],
];
export const subjectOf = (text: string): Subject | undefined =>
  SUBJECTS.find(([, re]) => re.test(text))?.[0];

const NAME: Record<Subject, string> = {
  laser: "טיפול בלייזר",
  wax: "שעווה",
  micro: "מיקרובליידינג",
  brows: "עיצוב גבות",
  face: "טיפול פנים",
  moles: "הסרת שומות",
};
const EXPLAIN: Record<Subject, string> = {
  laser:
    "בהסרת שיער בלייזר קרן אור נקלטת בצבע שבשערה, מחממת את שורש השערה ומחלישה אותו. עושים סדרה של טיפולים, והתוצאה היא הפחתה משמעותית של השיער.",
  wax: "בהסרה בשעווה מורחים שעווה על העור ומושכים אותה, והשערות יוצאות מהשורש. לכן העור נשאר חלק זמן רב יותר מאשר בגילוח.",
  micro:
    "מיקרובליידינג הוא איפור לגבות שמחזיק זמן ממושך: מציירים בעדינות קווים דקים של צבע בשכבה העליונה של העור, שנראים כמו שערות.",
  brows: "בעיצוב גבות מסירים שערות מיותרות ומסדרים את צורת הגבה כך שתתאים לפנים.",
  face: "טיפול פנים הוא טיפוח של עור הפנים, שכולל בדרך כלל ניקוי, פילינג עדין, מסכה ולחות, לפי סוג העור.",
  moles:
    "שומה היא נקודה כהה על העור. לפני כל הסרה חשוב שרופא עור יבדוק אותה, ובמיוחד אם השתנתה בגודל, בצבע או בצורה.",
};

/** An answer from the information page, found by the words of its question. */
function faq(words: string): string {
  for (const topic of faqTopics) {
    const hit = topic.items.find(([q]) => q.includes(words));
    if (hit) return hit[1];
  }
  return "";
}

type Guide = { before: string[]; after: string[] };
const guide = (s: Subject): Guide => {
  const g: Record<Subject, Guide> = {
    laser: { before: [laserInstructions[0]!], after: laserInstructions.slice(1) },
    wax: { before: [faq("אורך השיער שצריך לשעווה")], after: [faq("אחרי שעווה")] },
    micro: { before: [], after: [faq("הגבות אחרי מיקרובליידינג")] },
    brows: { before: [], after: [] },
    face: { before: [faq("איך להגיע לטיפול")], after: [faq("העור אחרי טיפול")] },
    moles: { before: [faq("לפני הסרת שומה")], after: [] },
  };
  return { before: g[s].before.filter(Boolean), after: g[s].after.filter(Boolean) };
};

type Concept = {
  asked: RegExp;
  title: string;
  answers: Partial<Record<Subject, () => string>>;
};
const word = (w: string) => `(^| )(ו)?(ב|ל|ה|מה)?(${w})( |$)`;
const CONCEPTS: Concept[] = [
  {
    title: "מקלחת",
    asked: /מקלחת|להתקלח|רחצה|להתרחץ|אמבטיה|מים חמים/,
    answers: { laser: () => laserInstructions[1]!, wax: () => faq("אחרי שעווה") },
  },
  {
    title: "ספורט",
    asked: /ספורט|כושר|פעילות גופנית|התעמלות|להתעמל|להזיע/,
    answers: { laser: () => laserInstructions[2]! },
  },
  {
    title: "שמש וים",
    asked: new RegExp(`שמש|שיזוף|שזופ|להשתזף|השתזפתי|בקיץ|בריכה|${word("ים")}`),
    answers: {
      laser: () => `${laserInstructions[3]}\n${faq("בקיץ או עם שיזוף")}`,
      wax: () => faq("אחרי שעווה"),
    },
  },
  {
    title: "קרם",
    asked: /קרם|לחות|מסנן|למרוח/,
    answers: {
      laser: () => laserInstructions[4]!,
      wax: () => faq("אחרי שעווה"),
      face: () => faq("העור אחרי טיפול"),
    },
  },
  {
    title: "גילוח",
    asked: /גילוח|לגלח|מגולח|להתגלח/,
    answers: { laser: () => laserInstructions[0]! },
  },
  {
    title: "הסרת שיער בין הטיפולים",
    asked: /פינצטה|לתלוש|תלישה|מריטה|בין הטיפולים|שעווה (לפני|אחרי) (ה)?לייזר/,
    answers: { laser: () => faq("בין הטיפולים") },
  },
  {
    title: "מספר הטיפולים",
    asked: /כמה טיפולים|כמה פעמים|סדרה|סדרת/,
    answers: { laser: () => faq("כמה טיפולים") },
  },
  {
    title: "כמה זמן זה מחזיק",
    asked: /מחזיק|לתמיד|לצמיתות|צומח שוב|חוזר לצמוח/,
    answers: { laser: () => faq("נעלם לתמיד"), micro: () => faq("כמה זמן מחזיק") },
  },
  {
    title: "צבע השיער",
    asked: /צבע שיער|צבע השיער|שיער (בהיר|לבן|בלונדיני|ג ינג י)/,
    answers: { laser: () => faq("כל צבע שיער") },
  },
  {
    title: "כאב",
    asked: /כואב|כאב|מכאיב/,
    answers: { laser: () => faq("זה כואב") },
  },
  {
    title: "איפור",
    asked: /איפור|להתאפר|מאופרת/,
    answers: { face: () => faq("איך להגיע לטיפול"), micro: () => faq("אחרי מיקרובליידינג") },
  },
  {
    title: "אורך השיער",
    asked: /אורך (ה)?שיער|כמה ארוך/,
    answers: { wax: () => faq("אורך השיער") },
  },
];

const EXPLAINS =
  /מה זה|מה זאת|מה זו |מה היא|מה הוא|תסבירי|להסביר|הסבר|איך (זה )?(עובד|פועל|נעשה|מתבצע)|ספרי (לי )?על/;
const isTopic = (w: string) =>
  !!w && !/^(זה|את|לי|זאת|בדיוק|הטיפול|בטיפול|הוא|היא|איך|עובד|פועל|קצת|בבקשה|אפשר|עוד)$/.test(w);
const BEFORE = /מתכוננ|להתכונן|הכנה|לפני/;
const AFTER = /אחרי|לאחר/;
const GUIDANCE = /הנחיות|הוראות|מה (אסור|מותר)|איך שומרים/;

const list = (lines: string[]) =>
  lines.length > 1 ? lines.map((l) => `• ${l}`).join("\n") : (lines[0] ?? "");

export type Explained = {
  /** Null when the question is about a subject the site has nothing on. */
  text: string | null;
  subject: Subject;
  chips: string[];
};

function followUps(subject: Subject): string[] {
  if (subject === "laser") return ["איך מתכוננים?", "אפשר להתקלח אחרי?", "זה כואב?"];
  const g = guide(subject);
  return [...(g.before.length ? ["איך מתכוננים?"] : []), ...(g.after.length ? ["ומה אחרי?"] : [])];
}

/** The answer about a treatment, or null when the message does not ask for an explanation or guidance. */
export function explain(
  t: string,
  remembered: Subject | undefined,
  services: Service[],
): Explained | null {
  const named = subjectOf(t);
  const subject = named ?? remembered;
  const concept = CONCEPTS.find((c) => c.asked.test(t));
  const wantsExplanation = EXPLAINS.test(t);
  const wantsBefore = BEFORE.test(t);
  const wantsAfter = AFTER.test(t);
  const wantsGuide = GUIDANCE.test(t);

  // A concept with no treatment in mind is answered only when a single treatment has guidance on it.
  const only = concept && Object.keys(concept.answers);
  const about = subject ?? (only?.length === 1 ? (only[0] as Subject) : undefined);
  if (!about) return null;
  // "What is X" about something unknown must not be answered with the treatment spoken of before.
  if (!named && !concept && wantsExplanation && t.replace(EXPLAINS, " ").split(" ").some(isTopic))
    return null;
  const chips = followUps(about);
  const own = services.find((s) => subjectOf(s.name) === about);

  // "Before" and "after" alone narrow a concept, they do not replace it.
  if (concept) {
    const answer = concept.answers[about]?.();
    return {
      text: answer ? `לגבי ${concept.title} ב${NAME[about]}:\n${answer}` : null,
      subject: about,
      // Not offering back the question just answered.
      chips: chips.filter((c) => !concept.asked.test(c)),
    };
  }
  const g = guide(about);
  const before = own?.preparation?.trim() ? [own.preparation.trim()] : g.before;
  const after = own?.aftercare?.trim() ? [own.aftercare.trim()] : g.after;
  if (wantsExplanation) {
    const lines = [...before, ...after];
    const intro = [EXPLAIN[about], own?.description?.trim()].filter(Boolean).join("\n");
    return {
      text: lines.length ? `${intro}\n\nההנחיות ל${NAME[about]}:\n${list(lines)}` : intro,
      subject: about,
      chips,
    };
  }
  // Short follow-ups ("and after?") count only once a treatment is being talked about.
  if (!wantsGuide && !wantsBefore && !wantsAfter) return null;
  const lines =
    wantsBefore && !wantsAfter
      ? before
      : wantsAfter && !wantsBefore
        ? after
        : [...before, ...after];
  const when = wantsBefore && !wantsAfter ? "לפני " : wantsAfter && !wantsBefore ? "אחרי " : "ל";
  return {
    text: lines.length ? `ההנחיות ${when}${NAME[about]}:\n${list(lines)}` : null,
    subject: about,
    chips,
  };
}
