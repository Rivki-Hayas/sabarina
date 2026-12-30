import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type CSSProperties } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { ArrowLeft, CalendarDays, Sparkles, Sun } from "lucide-react";
import { ContactButton, RouteError, RouteNotFound } from "@/components/clinic";
import { CalendarIcon, LaserIcon, FaceIcon, BrowIcon, MoleIcon } from "@/components/info-icons";
import { laserInstructions, pageHead } from "@/lib/clinic-config";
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

const looks: Record<string, { icon: typeof CalendarIcon; short: string }> = {
  appointments: { icon: CalendarIcon, short: "תורים" },
  "laser-care": { icon: LaserIcon, short: "לייזר" },
  face: { icon: FaceIcon, short: "טיפולי פנים" },
  "hair-brows": { icon: BrowIcon, short: "שעווה וגבות" },
  moles: { icon: MoleIcon, short: "שומות" },
};

/** The first instruction is for before the treatment, the rest for after it. */
function LaserCare() {
  const [before, ...after] = laserInstructions;
  return (
    <div id="laser" className="laser-care">
      <article>
        <h3>
          <Sparkles size={18} aria-hidden="true" /> לפני הטיפול
        </h3>
        <p>{before}</p>
      </article>
      <article>
        <h3>
          <Sun size={18} aria-hidden="true" /> אחרי הטיפול
        </h3>
        <ul>
          {after.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </article>
    </div>
  );
}

function Info() {
  // The address names the topic (/info#face); "laser" is the older link to the instructions.
  const hash = useRouterState({ select: (s) => s.location.hash });
  const [tab, setTab] = useState(faqTopics[0]!.id);
  const navigate = Route.useNavigate();
  useEffect(() => {
    const id = hash === "laser" ? "laser-care" : hash;
    if (!faqTopics.some((t) => t.id === id)) return;
    setTab(id);
    if (hash === "laser")
      requestAnimationFrame(() => document.getElementById("laser")?.scrollIntoView());
  }, [hash]);
  const choose = (id: string) => {
    setTab(id);
    void navigate({
      to: ".",
      hash: id,
      replace: true,
      resetScroll: false,
      hashScrollIntoView: false,
    });
  };
  return (
    <div className="info-page">
      <header className="info-hero">
        <span className="eyebrow">כל מה שרצית לשאול</span>
        <h1>מידע ושאלות נפוצות</h1>
        <p>בחרי נושא, והתשובות כאן.</p>
      </header>
      <Tabs.Root dir="rtl" value={tab} onValueChange={choose} className="info-body">
        <Tabs.List className="info-tabs" aria-label="נושאים">
          {faqTopics.map(({ id }) => {
            const { icon: Icon, short } = looks[id]!;
            return (
              <Tabs.Trigger key={id} value={id} className="info-tab" data-in="">
                <span className="why-icon" aria-hidden="true">
                  <Icon />
                </span>
                <span>{short}</span>
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>
        {faqTopics.map(({ id, title, items }) => (
          // Every topic stays in the page, so search engines read all the answers.
          <Tabs.Content key={id} value={id} forceMount className="info-panel">
            <h2>{title}</h2>
            {id === "laser-care" && <LaserCare />}
            <Accordion type="single" collapsible className="info-list">
              {items.map(([q, a], i) => (
                <AccordionItem
                  key={q}
                  value={`${id}-${i}`}
                  className="info-item"
                  style={{ "--i": Math.min(i, 5) } as CSSProperties}
                >
                  <AccordionTrigger>{q}</AccordionTrigger>
                  <AccordionContent>{a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Tabs.Content>
        ))}
      </Tabs.Root>
      <div className="info-end">
        <h2>לא מצאת תשובה?</h2>
        <p>נשמח לעזור. המידע כאן כללי ואינו מחליף ייעוץ אישי, ובשאלות רפואיות יש לפנות לרופא.</p>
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
