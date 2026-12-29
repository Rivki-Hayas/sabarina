import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { TreatmentCircles, RouteError, RouteNotFound } from "@/components/clinic";
import { clinicConfig, pageHead } from "@/lib/clinic-config";
import { servicesQuery } from "@/lib/queries";
export const Route = createFileRoute("/treatments")({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): { t?: string } =>
    typeof s["t"] === "string" ? { t: s["t"] } : {},
  head: () => pageHead("הטיפולים | סברינה", "מבחר טיפולים לפנים ולגוף בקליניקה."),
  loader: ({ context }) => context.queryClient.ensureQueryData(servicesQuery),
  component: Treatments,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});
function Treatments() {
  const { data: services } = useSuspenseQuery(servicesQuery);
  const { t } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="page-wrap">
      <div className="section-heading">
        <span className="eyebrow">זמן לעצמך</span>
        <h1>הטיפולים שלנו</h1>
        <p>לחצי על טיפול כדי לקרוא עליו ולקבוע תור.</p>
        <p className="treatments-about">{clinicConfig.about.join(" ")}</p>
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
      <p className="centered">
        <Link to="/booking" className="text-link">
          לקביעת תור <ArrowLeft size={18} />
        </Link>
      </p>
    </div>
  );
}
