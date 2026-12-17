// להשלמה: פרטי הקליניקה האמיתיים בלבד. שדה ריק אינו מוצג באתר.
export const clinicConfig = {
  phone: '0548499731',
  email: '', // להשלמה: כתובת המייל של הקליניקה
  address: '', // להשלמה
  about: '', // להשלמה
  ownerName: '', // להשלמה: בעלת מאגר המידע
  accessibilityContact: '', // להשלמה: שם אשת הקשר לנגישות
  webFontLicensed: false,
};
export const laserInstructions = ['יש להגיע לטיפול לאחר גילוח האזורים בגוף, מלבד הפנים והעורף.','להתקלח במים נעימים, פושרים עד קרים, ב-24 השעות שלאחר הטיפול.','לא לעשות פעילות גופנית מאומצת במשך 48 שעות.','לא להיחשף לשמש, כגון שיזוף, ים או בריכה, במשך 48 שעות.','למרוח קרם הגנה ומסנן קרינה.'];
export const isLaser = (name: string) => name.includes('לייזר');
/** Email once the clinic supplies an address; the phone until then. */
export function contactHref(subject?: string) {
  if (clinicConfig.email) return `mailto:${clinicConfig.email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
  return `tel:${clinicConfig.phone}`;
}
export const TODO = '[להשלמה]';
export function pageHead(title: string, description: string) { return {meta:[{title},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}; }
