import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Sparkles, HeartHandshake, Leaf, CalendarDays } from "lucide-react";
import { SuccessIcon, ProIcon, YearsIcon, HappyIcon } from "@/components/reason-icons";
import {
  TreatmentCircles,
  RouteError,
  RouteNotFound,
  logo,
  marble,
  cactus,
} from "@/components/clinic";
import { pageHead, clinicConfig } from "@/lib/clinic-config";
import { hoursQuery, productsQuery, servicesQuery } from "@/lib/queries";
import { ProductsTicker } from "@/components/products-ticker";
import { FlowLines, FlowWords } from "@/components/flow-lines";
import { HeroLogo } from "@/components/hero-logo";
import { VisitSection } from "@/components/visit";
const reasons = [
  { icon: SuccessIcon, title: "אחוזי הצלחה גבוהים", text: "עובדים נכון, בסבלנות, ורואים תוצאות." },
  { icon: ProIcon, title: "מקצוענות", text: "לימודים בגלית איטליה ובגלרי אקדמי, וגם מרצה." },
  { icon: YearsIcon, title: "13 שנות ניסיון", text: "ידיים מיומנות ועין שמבחינה בכל פרט." },
  { icon: HappyIcon, title: "מאות לקוחות מרוצות", text: "והחיוך ביציאה אומר הכול." },
];
export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): { t?: string; p?: string } => ({
    ...(typeof s["t"] === "string" ? { t: s["t"] } : {}),
    ...(typeof s["p"] === "string" ? { p: s["p"] } : {}),
  }),
  head: () => {
    const h = pageHead(
      "סברינה | קוסמטיקה פרא רפואית",
      "קליניקת סברינה לקוסמטיקה פרא רפואית בבית שמש. מרחב של שקט וטיפוח: טיפולים, לייזר וקביעת תור באתר.",
    );
    const image = clinicConfig.siteUrl + logo.url;
    return {
      meta: [
        ...h.meta,
        { property: "og:image", content: image },
        { property: "og:url", content: clinicConfig.siteUrl },
        { property: "og:site_name", content: "סברינה" },
      ],
      links: [{ rel: "canonical", href: clinicConfig.siteUrl }],
      scripts: [
        // The name Google shows above the result, instead of the bare domain.
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "סברינה",
            alternateName: "Sabarina",
            url: clinicConfig.siteUrl,
          }),
        },
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BeautySalon",
            name: "סברינה, קוסמטיקה פרא רפואית",
            url: clinicConfig.siteUrl,
            telephone: clinicConfig.phone,
            image,
          }),
        },
      ],
    };
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(servicesQuery),
      context.queryClient.ensureQueryData(hoursQuery),
      // The products strip is extra: the home page still opens if it cannot be read.
      context.queryClient.prefetchQuery(productsQuery),
    ]),
  component: Index,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});
function Index() {
  const { data: services } = useSuspenseQuery(servicesQuery);
  const { t, p } = Route.useSearch();
  const navigate = Route.useNavigate();
  const online = services.some((s) => s.is_active);
  return (
    <>
      <section className="hero">
        <img
          className="marble-bg"
          src={marble.url}
          alt=""
          width="1440"
          height="1152"
          fetchPriority="high"
        />
        <div className="hero-content">
          <span className="hero-kicker">
            <span /> מקום לעצמך <span />
          </span>
          <HeroLogo />
          <h1>
            <span className="line-mask">
              <span>הרגע שלך.</span>
            </span>{" "}
            <span className="line-mask">
              <span>היופי שבך.</span>
            </span>
          </h1>
          <p>טיפול מדויק, יחס אישי, ומקום לעצור לרגע.</p>
          <div className="hero-actions">
            <Link to="/booking" className="primary">
              <CalendarDays size={19} />
              קביעת תור
              <ArrowLeft size={17} />
            </Link>
            <Link to="/treatments" className="secondary">
              לצפייה בטיפולים
              <ArrowLeft size={18} />
            </Link>
          </div>
          {!online && <span className="hero-note">קביעת תורים אונליין תיפתח בקרוב</span>}
        </div>
      </section>
      <section className="about-section">
        <FlowLines>
          <span className="about-rule fl" aria-hidden="true" />
        </FlowLines>
        <div className="about-inner">
          <FlowLines>
            <h2 className="fl">קצת עליי</h2>
            <div className="about-text">
              {clinicConfig.about.map((line) => (
                <p key={line}>
                  <FlowWords text={line} />
                </p>
              ))}
            </div>
            <p className="about-motto">
              <span className="fl">מקום קטן.</span> <span className="fl">תשומת לב גדולה.</span>
            </p>
            <div className="about-values">
              <span className="fl">
                <HeartHandshake size={22} />
                יחס אישי
              </span>
              <span className="fl">
                <Sparkles size={22} />
                תשומת לב לפרטים
              </span>
              <span className="fl">
                <Leaf size={22} />
                זמן לעצמך
              </span>
            </div>
          </FlowLines>
          <div className="about-art reveal">
            <img
              src={cactus.url}
              width="210"
              height="220"
              alt="סמל הצבר של סברינה"
              loading="lazy"
            />
            <span className="art-ring" />
          </div>
        </div>
      </section>
      <section className="why-section section-wrap" aria-label="היתרונות שלנו">
        <ul className="why-list">
          {reasons.map(({ icon: Icon, title, text }) => (
            <li key={title} className="reveal">
              <span className="why-icon" aria-hidden="true">
                <Icon />
              </span>
              <h2>{title}</h2>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="treatments-section section-wrap">
        <div className="section-heading reveal">
          <span className="eyebrow">כל אחת והטיפול שלה</span>
          <h2>מה נעשה בשבילך?</h2>
          <p>לחצי על טיפול כדי לקרוא עליו ולקבוע תור.</p>
        </div>
        <TreatmentCircles
          services={services}
          openId={t}
          onOpen={(id) =>
            void navigate({ to: ".", search: (p) => ({ ...p, t: id }), resetScroll: false })
          }
          onClose={() =>
            void navigate({
              to: ".",
              search: (p) => {
                const { t: _t, ...rest } = p;
                return rest;
              },
              replace: true,
              resetScroll: false,
            })
          }
        />
        <div className="action-row reveal">
          <Link to="/treatments" className="secondary soft">
            כל הטיפולים <ArrowLeft size={18} />
          </Link>
        </div>
      </section>
      <ProductsTicker
        openId={p}
        onOpen={(id) =>
          void navigate({
            to: ".",
            search: (prev) => ({ ...prev, p: id }),
            hash: "products",
            resetScroll: false,
            hashScrollIntoView: false,
          })
        }
        onClose={() =>
          void navigate({
            to: ".",
            search: (prev) => {
              const { p: _p, ...rest } = prev;
              return rest;
            },
            hash: "products",
            replace: true,
            resetScroll: false,
            hashScrollIntoView: false,
          })
        }
      />
      <section className="info-teaser section-wrap reveal" aria-labelledby="info-teaser-title">
        <span className="eyebrow">לפני שאת מגיעה</span>
        <h2 id="info-teaser-title">יש לך שאלה?</h2>
        <p>הנחיות לפני ואחרי לייזר ותשובות לשאלות נפוצות, לפי נושאים.</p>
        <Link to="/info" className="secondary">
          למידע ושאלות
          <ArrowLeft size={18} />
        </Link>
      </section>
      <VisitSection />
    </>
  );
}
