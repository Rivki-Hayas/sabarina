import { createFileRoute } from '@tanstack/react-router';
import { pageHead, TODO } from '@/lib/clinic-config';
import { useClinic } from '@/hooks/use-clinic';

export const Route = createFileRoute('/accessibility')({ head: () => pageHead('הצהרת נגישות | סברינה', 'התאמות הנגישות באתר סברינה, מגבלות ידועות ודרכי פנייה בנושא נגישות.'), component: Accessibility });
function Accessibility() {
  const clinic = useClinic();
  return (
    <article className="page-wrap prose">
      <h1>הצהרת נגישות</h1>
      <p>עדכון אחרון: {TODO}</p>
      <h2>רמת ההתאמה</h2>
      <p>האתר נבנה במטרה לעמוד בתקן הישראלי ת"י 5568 ברמה AA (המבוסס על WCAG 2.1). האתר עדיין לא עבר בדיקת נגישות מלאה על ידי מורשה נגישות, ולכן איננו מצהירות על עמידה מלאה בתקן.</p>
      <h2>ההתאמות שבוצעו באתר</h2>
      <ul>
        <li>אפשר להשתמש בכל האתר, כולל קביעת התור, במקלדת בלבד.</li>
        <li>סימון פוקוס ברור וקישור "דלגי לתוכן" בראש כל עמוד.</li>
        <li>צבעי טקסט וכפתורים בניגודיות מספקת.</li>
        <li>טקסט חלופי לתמונות, תוויות לכל שדה, והודעות שגיאה שמוקראות על ידי קורא מסך.</li>
        <li>בחירת היום והשעה בנויה מכפתורים רגילים עם שם מלא לכל יום ושעה.</li>
        <li>חלונות קופצים שומרים את הפוקוס בתוכם ונסגרים במקש Escape.</li>
        <li>אפשר להגדיל את התצוגה עד 200% בלי לאבד תוכן.</li>
        <li>האנימציות כבות אוטומטית אם ביקשת זאת בהגדרות המכשיר.</li>
      </ul>
      <h2>מגבלות ידועות</h2>
      <ul>
        <li>באזור הניהול, הזזת תור בגרירה אינה זמינה במקלדת. במקומה יש כפתור "הזזת תור".</li>
        <li>תמונות מוצרים מועלות על ידי הקליניקה, וייתכן שחלקן יופיעו בלי תיאור מפורט.</li>
      </ul>
      <h2>נגישות הקליניקה</h2>
      <ul><li>חניה: {TODO}</li><li>כניסה: {TODO}</li><li>שירותים: {TODO}</li></ul>
      <h2>פניות בנושא נגישות</h2>
      <p>נתקלת בקושי? נשמח לדעת ולתקן. {clinic.accessibilityContact ? `אשת הקשר לנגישות: ${clinic.accessibilityContact}. ` : ''}{clinic.email ? <>אימייל: <bdi>{clinic.email}</bdi>. </> : null}טלפון: <bdi>{clinic.phone}</bdi>.</p>
    </article>
  );
}
