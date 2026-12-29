// פרטי הקליניקה האמיתיים בלבד. כתובת, מייל, בעלת המאגר ואשת הקשר לנגישות נערכים במסך הניהול "פרטי הקליניקה".
export const clinicConfig = {
  phone: "0548499731",
  siteUrl: "https://sabarina.app",
  replyEmail: "sararbaron@gmail.com", // replies to the site's emails arrive here
  about:
    "אני קוסמטיקאית כבר 13 שנה. למדתי בגלית איטליה ובגלרי אקדמי, וכיום אני גם מרצה בגלרי אקדמי. לאורך השנים צברתי ניסיון רב בהתאמת מוצרים, ואת כל הדרך אני עושה איתך בסבלנות.",
  // one line about the cosmetician's background, shown with the treatments
  credentials: "13 שנות ניסיון כקוסמטיקאית · למדתי בגלית איטליה ובגלרי אקדמי · מרצה בגלרי אקדמי",
  webFontLicensed: false,
};
export const laserInstructions = [
  "יש להגיע לטיפול לאחר גילוח האזורים בגוף, מלבד הפנים והעורף.",
  "להתקלח במים נעימים, פושרים עד קרים, ב-24 השעות שלאחר הטיפול.",
  "לא לעשות פעילות גופנית מאומצת במשך 48 שעות.",
  "לא להיחשף לשמש, כגון שיזוף, ים או בריכה, במשך 48 שעות.",
  "למרוח קרם הגנה ומסנן קרינה.",
];
export const isLaser = (name: string) => name.includes("לייזר");
/** Areas a customer can ask for in a laser treatment. `all` stands for its whole group. */
export const laserAreas: { name: string; all?: string; areas: string[] }[] = [
  {
    name: "פנים",
    all: "כל הפנים",
    areas: ["כל הפנים", "שפם", "סנטר", "לחיים", "פאות", "בין הגבות", "צוואר", "עורף"],
  },
  {
    name: "גוף",
    areas: [
      "בתי שחי",
      "ידיים מלאות",
      "חצי ידיים",
      "כפות ידיים",
      "רגליים מלאות",
      "חצי רגליים",
      "כפות רגליים",
      "גב",
      "כתפיים",
      "בטן",
    ],
  },
];
/** Email once the clinic supplies an address; the phone until then. */
export function contactHref(email: string, subject?: string) {
  if (email) return `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
  return `tel:${clinicConfig.phone}`;
}
export const TODO = "[להשלמה]";
export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
