import { createFileRoute, Link } from "@tanstack/react-router";
import type { CSSProperties } from "react";
import { CalendarDays, Flower2, ScanFace, Search, Zap, ArrowLeft } from "lucide-react";
import { ContactButton, LaserCard, RouteError, RouteNotFound } from "@/components/clinic";
import { pageHead } from "@/lib/clinic-config";
import { faqTopics } from "@/lib/faq";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";

export const Route = createFileRoute("/info")({
  staticData: { sitemap: true },
  head: () =>
    pageHead(
      "מידע ושאלות נפוצות | סברינה",
      "הנחיות לפני ואחרי טיפול לייזר ותשובות לשאלות נפוצות על תורים וטיפולים.",
    ),
  component: Info,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const icons = {
  appointments: CalendarDays,
  "laser-care": Zap,
  face: ScanFace,
  "hair-brows": Flower2,
  moles: Search,
} as Record<string, typeof Zap>;

function Info() {
  return (
    <div className="page-wrap info-page">
      <div className="section-heading">
        <span className="eyebrow">כל מה שרצית לשאול</span>
        <h1>מידע ושאלות נפוצות</h1>
        <p>בחרי נושא, ולחצי על שאלה כדי לקרוא את התשובה.</p>
      </div>
      <nav className="info-topics" aria-label="נושאים">
        {faqTopics.map(({ id, title }) => {
          const Icon = icons[id] ?? Search;
          return (
            <Link key={id} to="/info" hash={id} replace>
              <Icon size={17} aria-hidden="true" />
              {title}
            </Link>
          );
        })}
      </nav>
      {faqTopics.map(({ id, title, items }) => {
        const Icon = icons[id] ?? Search;
        return (
          <section key={id} id={id} className="info-topic faq-section" aria-labelledby={`${id}-h`}>
            <header className="reveal">
              <span className="info-icon" aria-hidden="true">
                <Icon size={24} />
              </span>
              <h2 id={`${id}-h`}>{title}</h2>
            </header>
            {id === "laser-care" && <LaserCard />}
            <Accordion type="single" collapsible className="info-list">
              {items.map(([q, a], i) => (
                <AccordionItem
                  key={q}
                  value={`${id}-${i}`}
                  className="reveal"
                  style={{ "--i": Math.min(i, 4) } as CSSProperties}
                >
                  <AccordionTrigger>{q}</AccordionTrigger>
                  <AccordionContent>{a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>
        );
      })}
      <div className="info-end reveal">
        <p>
          המידע כאן כללי ואינו מחליף ייעוץ אישי. בשאלות רפואיות יש לפנות לרופא.
          <br />
          לא מצאת תשובה? נשמח לעזור.
        </p>
        <div className="confirm-actions">
          <ContactButton className="secondary" />
          <Link to="/booking" className="primary">
            <CalendarDays size={18} />
            קביעת תור
            <ArrowLeft size={17} />
          </Link>
        </div>
      </div>
    </div>
  );
}
