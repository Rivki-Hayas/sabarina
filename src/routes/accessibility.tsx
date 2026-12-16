import { createFileRoute } from '@tanstack/react-router';
import { pageHead } from '@/lib/clinic-config';
export const Route=createFileRoute('/accessibility')({head:()=>pageHead('סברינה','קליניקת סברינה'),component:()=> <div className="page-wrap"><p>העמוד בהכנה</p></div>});
