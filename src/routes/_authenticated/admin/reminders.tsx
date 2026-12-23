import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { Loading, StateCard } from '@/components/clinic';
import { supabase } from '@/integrations/supabase/client';
import { pageHead } from '@/lib/clinic-config';
import { fmtDate, fmtTime } from '@/lib/time';

export const Route = createFileRoute('/_authenticated/admin/reminders')({
  head: () => pageHead('תזכורות ללקוחות | סברינה', 'ניהול תזכורות במייל לפני התור.'),
  component: Reminders,
});

const DAY = 86_400_000;
type Row = { id: string; customer_name: string; customer_email: string | null; start_time: string; reminder_key: string | null; services: { name: string } | null };

function stateOf(r: Row, now: number) {
  if (!r.customer_email) return 'אין כתובת אימייל';
  const sendAt = Date.parse(r.start_time) - DAY;
  if (sendAt <= now) return r.reminder_key ? 'התזכורת יצאה לשליחה' : 'התור נקבע פחות מ-24 שעות מראש, בלי תזכורת';
  return r.reminder_key ? `תישלח ב-${fmtDate(sendAt)}, ${fmtTime(sendAt)}` : 'תתוזמן אוטומטית בימים הקרובים';
}

function Reminders() {
  const q = useQuery({ queryKey: ['admin', 'reminders'], queryFn: async () => {
    const { data, error } = await supabase.from('appointments').select('id,customer_name,customer_email,start_time,reminder_key,services(name)').eq('status', 'confirmed').gt('start_time', new Date().toISOString()).order('start_time').limit(200);
    if (error) throw error;
    return { rows: data as unknown as Row[], now: Date.now() };
  } });
  const rows = q.data?.rows ?? [];
  const withEmail = rows.filter((r) => r.customer_email).length;
  return <div className="admin-page">
    <div className="admin-head"><h1>תזכורות ללקוחות</h1></div>
    <p className="admin-note">תזכורת במייל לפני התור, כדי לצמצם שיחות ולתת ללקוחות להתנהל בעצמן.</p>
    <section className="form-card" aria-labelledby="reminder-status">
      <h2 id="reminder-status">תזכורת במייל 24 שעות לפני התור</h2>
      <p>כל לקוחה שמסרה כתובת אימייל בקביעת התור מקבלת תזכורת אחת, 24 שעות לפני התור. ביטול תור מבטל את התזכורת שלו, והזזת תור מעדכנת אותה.</p>
      <p>המיילים נשלחים מהכתובת <bdi>noreply@sabarina.app</bdi>. מצב אימות הכתובת ומיילים שנשלחו מופיעים ב-Lovable תחת ״עוד ← מיילים״.</p>
      <p className="admin-note">לקוחה שלא מסרה אימייל, או שקבעה תור פחות מ-24 שעות מראש, לא מקבלת תזכורת.</p>
      <Link to="/admin/schedule" className="secondary">ללוח התורים</Link>
    </section>
    <section className="admin-section" aria-labelledby="reminder-list">
      <h2 id="reminder-list">תורים קרובים ותזכורות</h2>
      {q.isPending ? <Loading rows={3} /> : q.isError ? <StateCard title="לא הצלחנו לטעון את התורים" action={<button className="primary" onClick={() => void q.refetch()}>לנסות שוב</button>}>בדקי את החיבור לאינטרנט.</StateCard> : !rows.length ? <div className="empty-note"><Mail size={26} aria-hidden="true" /><p>אין תורים עתידיים.</p></div> : <>
        <p className="admin-note" role="status">{rows.length} תורים עתידיים, מתוכם {withEmail} עם כתובת אימייל.</p>
        <ul className="appt-list" style={{ listStyle: 'none', padding: 0 }}>{rows.map((r) => <li key={r.id} className="appt-row"><div><strong>{r.customer_name}</strong><span>{r.services?.name ?? 'טיפול'} · {fmtDate(r.start_time)}, <bdi>{fmtTime(r.start_time)}</bdi></span></div><span>{stateOf(r, q.data?.now ?? 0)}</span></li>)}</ul>
      </>}
    </section>
  </div>;
}
