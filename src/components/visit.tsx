import { useSuspenseQuery } from "@tanstack/react-query";
import { House, MapPin, MessageCircle, Phone } from "lucide-react";
import { useClinic } from "@/hooks/use-clinic";
import { weeklyHours } from "@/lib/opening-hours";
import { hoursQuery } from "@/lib/queries";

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
                <bdi>{l.hours}</bdi>
              </dd>
            </div>
          ))}
        </dl>
        <p className="field-hint">בחגים השעות משתנות. בקביעת תור מוצגים רק מועדים פתוחים.</p>
        {clinic.address && (
          <>
            <p className="visit-address">
              <House size={18} aria-hidden="true" />
              קליניקה פרטית
            </p>
            <p className="visit-address">
              <MapPin size={18} aria-hidden="true" />
              {clinic.address}
            </p>
          </>
        )}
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
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clinic.address)}`}
            >
              <MapPin size={18} />
              ניווט
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
