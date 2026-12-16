import { createFileRoute } from '@tanstack/react-router';
import { TreatmentCircles, ContactButton } from '@/components/clinic';
import { pageHead } from '@/lib/clinic-config';
export const Route=createFileRoute('/treatments')({head:()=>pageHead('הטיפולים | סברינה','מבחר טיפולים לפנים ולגוף בקליניקה.'),component:()=> <div className="page-wrap"><div className="section-heading"><span className="eyebrow">זמן לעצמך</span><h1>הטיפולים שלנו</h1><p>לחצי על טיפול כדי להכיר אותו ולפנות לקליניקה.</p></div><TreatmentCircles/><div className="empty-card"><h2>לא בטוחה מה לבחור?</h2><p>נשמח לעזור לך לבחור בשיחה אישית.</p><ContactButton label="בואי נדבר"/></div></div>});
