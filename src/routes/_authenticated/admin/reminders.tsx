import { createFileRoute, Link } from '@tanstack/react-router';
import { pageHead } from '@/lib/clinic-config';

export const Route = createFileRoute('/_authenticated/admin/reminders')({
  head: () => pageHead('תזכורות ללקוחות | סברינה', 'ניהול תזכורות במייל לפני התור.'),
  component: Reminders,
});

function Reminders() {
  return <div className="admin-page">
    <div className="section-heading"><span className="eyebrow">ניהול הקליניקה</span><h1>תזכורות ללקוחות</h1><p>תזכורת במייל לפני התור, כדי לצמצם שיחות ולתת ללקוחות להתנהל בעצמן.</p></div>
    <section className="form-card" aria-labelledby="reminder-status">
      <h2 id="reminder-status">שליחת התזכורות עדיין לא פעילה</h2>
      <p><strong>מועד התזכורת שנבחר: 24 שעות לפני התור.</strong></p>
      <p role="status">לא נשלחו ולא תוזמנו תזכורות. לפני ההפעלה נדרשות ההשלמות הבאות:</p>
      <ol>
        <li>הגדרת הדומיין sabarina.app כשולח המיילים של הקליניקה (נשאר לביצוע).</li>
        <li>כתובת אימייל בפרטי הלקוחה בקביעת התור: בוצע. השדה אינו חובה.</li>
      </ol>
      <p>לאחר ההשלמה ניתן יהיה לחבר שליחה אמיתית וניהול תזכורות. ביטול או הזזת תור צריכים לעדכן גם את התזכורת שלו.</p>
      <Link to="/admin/schedule" className="secondary">חזרה ללוח התורים</Link>
    </section>
    <section className="admin-section" aria-labelledby="reminder-preview">
      <h2 id="reminder-preview">נוסח מוצע לתזכורת</h2>
      <div className="form-card"><p>שלום, מזכירות לך את התור שלך בסברינה.</p><p>במייל יופיעו שם הטיפול, התאריך והשעה של התור שלך.</p><p>לצפייה בתורים ולביטול בהתאם למדיניות הקליניקה, היכנסי לחשבון שלך באתר.</p></div>
      <p className="admin-note">זוהי תצוגה מקדימה בלבד, לא מייל שנשלח.</p>
    </section>
  </div>;
}