/** The auth service's error messages, in the words the site uses. */
export function authError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "האימייל או הסיסמה אינם נכונים";
  if (m.includes("not confirmed"))
    return "עוד לא אישרת את כתובת האימייל. חפשי את המייל ששלחנו ולחצי על הקישור.";
  if (m.includes("already registered")) return "כבר יש חשבון עם האימייל הזה. נסי להיכנס.";
  if (m.includes("different from the old"))
    return "זו הסיסמה הנוכחית שלך. בחרי סיסמה חדשה, או היכנסי עם הנוכחית.";
  if (m.includes("password"))
    return "הסיסמה חלשה מדי או שהופיעה בדליפת סיסמאות. בחרי סיסמה אחרת, לפחות 8 תווים.";
  if (m.includes("rate") || m.includes("seconds")) return "יותר מדי ניסיונות. המתיני דקה ונסי שוב.";
  return "משהו השתבש. בדקי את החיבור לאינטרנט ונסי שוב.";
}
