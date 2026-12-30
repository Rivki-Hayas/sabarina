import { Link, useRouter, useRouterState, type ErrorComponentProps } from "@tanstack/react-router";
import { Logo, selectableLink } from "@/components/logo";
import {
  CalendarDays,
  Home,
  Leaf,
  UserRound,
  ArrowLeft,
  Phone,
  Mail,
  House,
  MapPin,
  Clock3,
  Eye,
  EyeOff,
  CircleHelp,
  MessageCircle,
  Navigation,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { DatePicker, TimePicker } from "@/components/pickers";
import logo from "@/assets/clinic-logo.png.asset.json";
import cactus from "@/assets/cactus-full.png.asset.json";
import marble from "@/assets/clinic-marble.webp.asset.json";
import { contactHref, isLaser, laserInstructions } from "@/lib/clinic-config";
import { useClinic } from "@/hooks/use-clinic";
import type { Service } from "@/lib/clinic.functions";
import { fmtPrice } from "@/lib/time";
import { weeklyHours } from "@/lib/opening-hours";
import { hoursQuery } from "@/lib/queries";
import { wazeLink } from "@/lib/waze";
import { Modal } from "@/components/modal";
import { NavLine, FrameLine } from "@/components/site-motion";
export { logo, cactus, marble };

const nav = [
  { to: "/", label: "בית", icon: Home },
  { to: "/treatments", label: "טיפולים", icon: Leaf },
  { to: "/booking", label: "קביעת תור", icon: CalendarDays },
  { to: "/info", label: "מידע ושאלות", icon: CircleHelp },
  { to: "/account", label: "החשבון שלי", icon: UserRound },
] as const;
export function Header() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <>
      <a className="skip-link" href="#main">
        דלגי לתוכן
      </a>
      <header className="site-header">
        <span className="bsd">בס״ד</span>
        <div className="header-inner">
          <Link to="/" aria-label="סברינה — דף הבית" {...selectableLink}>
            <Logo className="brand-mark" width={185} height={48} />
          </Link>
          <nav className="desktop-nav" aria-label="ניווט ראשי">
            {nav
              .filter((n) => n.to != "/booking")
              .map((n) => (
                <Link
                  key={n.label}
                  to={n.to}
                  className={path === n.to ? "active" : ""}
                  aria-current={path === n.to ? "page" : undefined}
                >
                  {n.label}
                </Link>
              ))}
            <NavLine path={path} />
          </nav>
          <Link to="/booking" className="primary header-book">
            <CalendarDays size={18} />
            קביעת תור
            <ArrowLeft size={17} />
          </Link>
        </div>
      </header>
      <nav className="mobile-nav" aria-label="ניווט בנייד">
        {nav.map((n) => (
          <Link
            key={n.label}
            to={n.to}
            aria-current={path === n.to ? "page" : undefined}
            className={`${path === n.to ? "active" : ""} ${n.to === "/booking" ? "booking-nav" : ""}`}
          >
            <n.icon size={21} />
            <span>{n.label}</span>
          </Link>
        ))}
        <NavLine path={path} />
      </nav>
    </>
  );
}

/** One contact action: email once the clinic address is set, the phone until then. */
export function ContactButton({
  label = "יצירת קשר",
  className = "text-link",
  subject,
}: {
  label?: string;
  className?: string;
  subject?: string;
}) {
  const clinic = useClinic();
  const Icon = clinic.email ? Mail : Phone;
  return (
    <a href={contactHref(clinic.email, subject)} className={className}>
      <Icon size={18} />
      {label}
    </a>
  );
}

export function Field({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  type = "text",
  inputMode,
  autoComplete,
  required,
  textarea,
  maxLength,
  rows = 3,
  dir,
  counter,
  min,
  step,
  list,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | undefined;
  hint?: ReactNode;
  type?: string;
  inputMode?: "tel" | "numeric" | "decimal" | "email" | "text";
  autoComplete?: string;
  required?: boolean;
  textarea?: boolean;
  maxLength?: number;
  rows?: number;
  dir?: "ltr" | "rtl";
  counter?: boolean;
  min?: string | number;
  step?: string | number;
  list?: string;
}) {
  const [reveal, setReveal] = useState(false);
  const secret = type === "password";
  const describedBy =
    [error ? `${id}-err` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    value,
    required,
    maxLength,
    dir,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    className: "field-input",
  } as const;
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {textarea ? (
        <textarea {...common} rows={rows} onChange={(e) => onChange(e.target.value)} />
      ) : type === "date" ? (
        <DatePicker
          id={id}
          value={value}
          onChange={onChange}
          min={typeof min === "string" ? min : undefined}
          describedBy={describedBy}
          invalid={error ? true : undefined}
        />
      ) : type === "time" ? (
        <TimePicker
          id={id}
          value={value}
          onChange={onChange}
          describedBy={describedBy}
          invalid={error ? true : undefined}
        />
      ) : (
        <div className={secret ? "field-secret" : "field-control"}>
          <input
            {...common}
            type={secret && reveal ? "text" : type}
            inputMode={inputMode}
            autoComplete={autoComplete}
            min={min}
            step={step}
            list={list}
            onChange={(e) => onChange(e.target.value)}
          />
          {secret && (
            <button
              type="button"
              className="pass-toggle"
              aria-pressed={reveal}
              aria-label="הצגת הסיסמה"
              onClick={() => setReveal((v) => !v)}
            >
              {reveal ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          )}
        </div>
      )}
      {counter && maxLength && (
        <span className="field-counter" aria-hidden="true">
          {value.length}/{maxLength}
        </span>
      )}
      {hint && (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} role="alert" className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function StateCard({
  title,
  children,
  action,
  icon,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="empty-card" role="status">
      {icon && (
        <span className="empty-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="skeleton-list" aria-busy="true" aria-label="טוען">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="skeleton-row" />
      ))}
    </div>
  );
}
export function RouteError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="page-wrap">
      <StateCard
        title="משהו השתבש בטעינה"
        action={
          <button
            className="primary"
            onClick={() => {
              void router.invalidate();
              reset();
            }}
          >
            לנסות שוב
          </button>
        }
      >
        בדקי את החיבור לאינטרנט ונסי שוב.
      </StateCard>
    </div>
  );
}
export function RouteNotFound() {
  return (
    <div className="page-wrap">
      <StateCard
        title="העמוד לא נמצא"
        action={
          <Link to="/" className="primary">
            לדף הבית
          </Link>
        }
      >
        ייתכן שהקישור השתנה.
      </StateCard>
    </div>
  );
}

const sections = [
  ["suitable_for", "למי זה מתאים"],
  ["preparation", "איך מתכוננים"],
  ["aftercare", "אחרי הטיפול"],
  ["important_info", "חשוב לדעת"],
] as const;
export function TreatmentModal({
  service,
  open,
  onClose,
  mode = "book",
  onSelect,
  preview,
  returnFocusId,
}: {
  returnFocusId?: string | undefined;
  service: Service | null;
  open: boolean;
  onClose: () => void;
  mode?: "book" | "select";
  onSelect?: (s: Service) => void;
  preview?: boolean;
}) {
  const last = useRef(service);
  if (service) last.current = service;
  const s = service ?? last.current;
  const footer = !s ? null : !s.is_active ? (
    <ContactButton label="לפרטים נוספים" subject={`פרטים על ${s.name}`} />
  ) : preview ? (
    <span className="primary wide" aria-disabled="true">
      קביעת תור לטיפול
    </span>
  ) : mode === "select" ? (
    <button className="primary wide" onClick={() => onSelect?.(s)}>
      בחירת הטיפול
    </button>
  ) : (
    <Link to="/booking" search={{ service: s.id }} className="primary wide">
      קביעת תור לטיפול
      <ArrowLeft size={17} />
    </Link>
  );
  return (
    <Modal
      returnFocusId={returnFocusId}
      open={open && !!s}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      title={s?.name ?? ""}
      hero={
        <>
          <img className="marble-bg" src={marble.url} alt="" width="1440" height="1152" />
          <span className="circle-art">
            <img src={cactus.url} alt="" width="120" height="125" />
          </span>
        </>
      }
      footer={footer}
    >
      {s && (
        <div className="treatment-detail">
          {!s.is_active ? (
            <p className="soon">פרטים בקרוב</p>
          ) : (
            <>
              {s.description?.trim() && <p className="pre">{s.description}</p>}
              <div className="meta-row">
                {s.duration_minutes != null && (
                  <span>
                    <Clock3 size={17} />
                    {s.duration_minutes} דקות
                  </span>
                )}
                {!!s.price && (
                  <span>
                    <bdi>{fmtPrice(s.price)}</bdi>
                  </span>
                )}
              </div>
              {sections.map(([key, title]) =>
                s[key]?.trim() ? (
                  <section key={key}>
                    <h3>{title}</h3>
                    <p className="pre">{s[key]}</p>
                  </section>
                ) : null,
              )}
              {isLaser(s.name) && (
                <section>
                  <h3>לפני ואחרי טיפול לייזר</h3>
                  <ol className="plain-list">
                    {laserInstructions.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ol>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
export function TreatmentCircles({
  services,
  openId,
  onOpen,
  onClose,
}: {
  services: Service[];
  openId: string | undefined;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const last = useRef(openId);
  if (openId) last.current = openId;
  if (!services.length) return <StateCard title="הטיפולים יתעדכנו בקרוב" />;
  return (
    <>
      <div className="treatment-circles">
        {services.map((s, i) => (
          <button
            key={s.id}
            id={`circle-${s.id}`}
            type="button"
            className="treatment-circle reveal"
            style={{ "--i": i % 9 } as CSSProperties}
            onClick={() => onOpen(s.id)}
          >
            <span className="circle-art">
              <img src={cactus.url} alt="" width="120" height="125" loading="lazy" />
              <FrameLine round />
            </span>
            <span>{s.name}</span>
          </button>
        ))}
      </div>
      <TreatmentModal
        returnFocusId={last.current ? `circle-${last.current}` : undefined}
        service={services.find((s) => s.id === openId) ?? null}
        open={!!openId}
        onClose={onClose}
      />
    </>
  );
}
/**
 * Plays the footer entrance every time the footer scrolls into view. The footer itself is watched and
 * never moves, so a pointer or scroll at its edge cannot set it off again and again.
 */
function useFooterEntrance() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      el.setAttribute("data-in", "");
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e) return;
        // In at 15% showing, reset only once it is completely out of sight.
        if (e.intersectionRatio >= 0.15) el.setAttribute("data-in", "");
        else if (!e.isIntersecting) el.removeAttribute("data-in");
      },
      { threshold: [0, 0.15] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

/** Opening hours as the manager set them; left out until they are read. */
function FooterHours() {
  const { data } = useQuery(hoursQuery);
  if (!data) return null;
  return (
    <div className="footer-col footer-hours">
      <h3>שעות פעילות</h3>
      <dl>
        {weeklyHours(data.hours).map((l) => (
          <div key={l.days}>
            <dt>{l.days}</dt>
            <dd>
              {l.hours.split(", ").map((range) => (
                <bdi key={range}>{range}</bdi>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <p className="footer-note">בחגים השעות משתנות. בקביעת תור מוצגים רק מועדים פתוחים.</p>
    </div>
  );
}

export function Footer() {
  const clinicConfig = useClinic();
  const whatsapp = `https://wa.me/972${clinicConfig.phone.slice(1)}`;
  const ref = useFooterEntrance();
  return (
    <footer ref={ref} className="site-footer">
      <img
        className="marble-bg"
        src={marble.url}
        alt=""
        width="1440"
        height="1152"
        loading="lazy"
      />
      <div className="footer-inner">
        <div className="footer-brand">
          <Logo part="full" width={160} height={136} />
        </div>
        <div className="footer-col">
          <h3>נשמח לפגוש אותך</h3>
          <ul>
            {clinicConfig.address && (
              <li>
                <House size={17} aria-hidden="true" />
                <span>קליניקה פרטית</span>
              </li>
            )}
            <li>
              <MapPin size={17} aria-hidden="true" />
              <span>{clinicConfig.address || "כתובת הקליניקה תעודכן בקרוב"}</span>
            </li>
            {clinicConfig.phone && (
              <li>
                <Phone size={17} aria-hidden="true" />
                <a href={`tel:${clinicConfig.phone}`} dir="ltr">
                  {clinicConfig.phone}
                </a>
              </li>
            )}
            {clinicConfig.email && (
              <li>
                <Mail size={17} aria-hidden="true" />
                <a href={`mailto:${clinicConfig.email}`} dir="ltr">
                  {clinicConfig.email}
                </a>
              </li>
            )}
          </ul>
          <div className="footer-actions">
            {clinicConfig.phone && (
              <a className="secondary" href={whatsapp} target="_blank" rel="noreferrer">
                <MessageCircle size={17} aria-hidden="true" />
                וואטסאפ
              </a>
            )}
            {clinicConfig.address && (
              <a
                className="secondary"
                href={wazeLink(clinicConfig.address)}
                target="_blank"
                rel="noreferrer"
              >
                <Navigation size={17} aria-hidden="true" />
                ווייז
              </a>
            )}
          </div>
        </div>
        <FooterHours />
        <div className="footer-col">
          <h3>קביעת תור</h3>
          <p>בוחרים טיפול, יום ושעה. בלי הרשמה.</p>
          <div className="action-row">
            <Link to="/booking" className="secondary soft">
              לבדיקת זמינות <ArrowLeft size={18} />
            </Link>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>כל הזכויות שמורות</span>
        <nav aria-label="קישורים נוספים">
          <Link to="/privacy">פרטיות</Link>
          <Link to="/accessibility">נגישות</Link>
          <Link to="/admin/schedule">כניסת מנהלת</Link>
        </nav>
      </div>
    </footer>
  );
}
