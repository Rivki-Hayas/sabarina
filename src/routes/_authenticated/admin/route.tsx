import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Building2, CalendarDays, Clock3, Leaf, ShoppingBag, Home, Mail, Construction } from "lucide-react";
import { Logo, selectableLink } from "@/components/logo";
import { StateCard } from "@/components/clinic";
import { supabase } from "@/integrations/supabase/client";

// The menu is only a convenience: every management read and write is checked again by the database.
export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  beforeLoad: async () => {
    const { data, error } = await supabase.rpc("is_admin");
    return { isAdmin: !error && data === true };
  },
  head: () => ({ meta: [{ title: "ניהול | סברינה" }, { name: "robots", content: "noindex" }] }),
  component: AdminLayout,
});
const links = [
  { to: "/admin/schedule", label: "לוח תורים", icon: CalendarDays },
  { to: "/admin/services", label: "טיפולים", icon: Leaf },
  { to: "/admin/products", label: "מוצרים", icon: ShoppingBag },
  { to: "/admin/hours", label: "זמינות", icon: Clock3 },
  { to: "/admin/reminders", label: "תזכורות", icon: Mail },
  { to: "/admin/details", label: "פרטים", icon: Building2 },
  { to: "/admin/access", label: "פיתוח", icon: Construction },
] as const;
function AdminLayout() {
  const { isAdmin } = Route.useRouteContext();
  if (!isAdmin)
    return (
      <div className="page-wrap">
        <StateCard
          title="אין לך הרשאה לאזור הניהול"
          action={
            <Link to="/" className="primary">
              לדף הבית
            </Link>
          }
        >
          האזור פתוח למנהלת הקליניקה בלבד.
        </StateCard>
      </div>
    );
  return (
    <div className="admin">
      <a className="skip-link" href="#admin-main">
        דלגי לתוכן
      </a>
      <aside className="admin-nav">
        <Link to="/" className="admin-logo" aria-label="חזרה לאתר" {...selectableLink}>
          <Logo label="סברינה" width={150} height={39} />
        </Link>
        <nav aria-label="ניהול">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              activeProps={{ className: "active", "aria-current": "page" }}
              title={l.label}
            >
              <l.icon size={21} />
              <span>{l.label}</span>
            </Link>
          ))}
          <Link to="/" title="לאתר">
            <Home size={21} />
            <span>לאתר</span>
          </Link>
        </nav>
      </aside>
      <div className="admin-main" id="admin-main">
        <Outlet />
      </div>
    </div>
  );
}
