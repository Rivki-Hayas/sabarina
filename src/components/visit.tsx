import { useSuspenseQuery } from "@tanstack/react-query";
import { MessageCircle, Navigation, Phone } from "lucide-react";
import { useClinic } from "@/hooks/use-clinic";
import { weeklyHours } from "@/lib/opening-hours";
import { hoursQuery } from "@/lib/queries";
import { wazeLink } from "@/lib/waze";

/** Home page: when the clinic is open and how to reach it. */
export function VisitSection() {
  const { data } = useSuspenseQuery(hoursQuery);
  const clinic = useClinic();
  const whatsapp = `https://wa.me/972${clinic.phone.slice(1)}`;
  return (
    <section className="visit-section section-wrap" aria-labelledby="visit-title">
      <div className="section-heading reveal">
        <span className="eyebrow">נשמח לפגוש אותך</span>
        <h2 id="visit-title">שעות ויצירת קשר</h2>
      </div>
      <div className="visit-card reveal">
        <dl className="visit-hours">
          {weeklyHours(data.hours).map((l) => (
            <div key={l.days}>
              <dt>{l.days}</dt>
              <dd>
                {l.hours.split(", ").map((range) => (
                  <bdi key={range} className={range === "סגור" ? "closed" : undefined}>
                    {range}
                  </bdi>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <p className="field-hint">בחגים השעות משתנות. בקביעת תור מוצגים רק מועדים פתוחים.</p>
        <div className="confirm-actions">
          <a className="secondary" href={`tel:${clinic.phone}`}>
            <Phone size={18} />
            חיוג
          </a>
          <a className="secondary" href={whatsapp} target="_blank" rel="noreferrer">
            <MessageCircle size={18} />
            וואטסאפ
          </a>
          {clinic.address && (
            <a
              className="secondary"
              target="_blank"
              rel="noreferrer"
              href={wazeLink(clinic.address)}
            >
              <Navigation size={18} />
              ווייז
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
