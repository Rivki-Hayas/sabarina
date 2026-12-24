import { createFileRoute } from "@tanstack/react-router";
import { FrameLine } from "@/components/site-motion";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ContactButton,
  Field,
  RouteError,
  RouteNotFound,
  StateCard,
  cactus,
} from "@/components/clinic";
import { Modal } from "@/components/modal";
import { pageHead } from "@/lib/clinic-config";
import { useClinic } from "@/hooks/use-clinic";
import { productsQuery } from "@/lib/queries";
import { fmtPrice } from "@/lib/time";

export const Route = createFileRoute("/products")({
  validateSearch: (s: Record<string, unknown>): { q?: string; cat?: string; p?: string } => ({
    ...(typeof s["q"] === "string" && s["q"] ? { q: s["q"] } : {}),
    ...(typeof s["cat"] === "string" && s["cat"] ? { cat: s["cat"] } : {}),
    ...(typeof s["p"] === "string" ? { p: s["p"] } : {}),
  }),
  head: () => pageHead("מוצרים | סברינה", "מוצרי הטיפוח שאפשר להזמין בקליניקת סברינה."),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery),
  component: Products,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Products() {
  const clinicConfig = useClinic();
  const { data: products } = useSuspenseQuery(productsQuery);
  const { q = "", cat, p } = Route.useSearch();
  const navigate = Route.useNavigate();
  const cats = [...new Set(products.map((x) => x.category).filter((c): c is string => !!c))];
  const term = q.trim().toLowerCase();
  const list = products.filter(
    (x) =>
      (!cat || x.category === cat) &&
      (!term ||
        x.name.toLowerCase().includes(term) ||
        (x.description ?? "").toLowerCase().includes(term)),
  );
  const open = products.find((x) => x.id === p) ?? null;
  const setCat = (c: string | undefined) =>
    void navigate({
      to: ".",
      search: (prev) => {
        const { cat: _c, ...rest } = prev;
        return c ? { ...rest, cat: c } : rest;
      },
      replace: true,
      resetScroll: false,
    });
  const close = () =>
    void navigate({
      to: ".",
      search: (prev) => {
        const { p: _p, ...rest } = prev;
        return rest;
      },
      replace: true,
      resetScroll: false,
    });
  return (
    <div className="page-wrap">
      <div className="section-heading">
        <span className="eyebrow">טיפוח בבית</span>
        <h1>המוצרים שלנו</h1>
      </div>
      {!products.length ? (
        <StateCard title="הקטלוג יתעדכן בקרוב">המוצרים של הקליניקה יופיעו כאן.</StateCard>
      ) : (
        <>
          <div className="catalog-tools">
            <Field
              id="pq"
              label="חיפוש מוצר"
              value={q}
              onChange={(v) =>
                void navigate({
                  to: ".",
                  search: (prev) => {
                    const { q: _q, ...rest } = prev;
                    return v ? { ...rest, q: v } : rest;
                  },
                  replace: true,
                  resetScroll: false,
                })
              }
            />
            {cats.length > 0 && (
              <div className="chips" role="group" aria-label="סינון לפי קטגוריה">
                <button aria-pressed={!cat} onClick={() => setCat(undefined)}>
                  הכול
                </button>
                {cats.map((c) => (
                  <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>
          {!list.length ? (
            <StateCard title="לא נמצאו מוצרים">נסי חיפוש אחר או קטגוריה אחרת.</StateCard>
          ) : (
            <ul className="product-grid">
              {list.map((x) => (
                <li key={x.id}>
                  <button
                    className="product-card"
                    onClick={() =>
                      void navigate({
                        to: ".",
                        search: (prev) => ({ ...prev, p: x.id }),
                        resetScroll: false,
                      })
                    }
                  >
                    <span className="product-img">
                      <img
                        src={x.image ?? cactus.url}
                        alt=""
                        className={x.image ? "" : "placeholder"}
                        width="400"
                        height="500"
                        loading="lazy"
                      />
                      <FrameLine />
                    </span>
                    <strong>{x.name}</strong>
                    <bdi>{fmtPrice(x.price)}</bdi>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <Modal
        open={!!open}
        onOpenChange={(o) => {
          if (!o) close();
        }}
        title={open?.name ?? ""}
        footer={
          open ? (
            <ContactButton
              className="primary wide"
              label={clinicConfig.email ? "להזמנה במייל" : "להזמנה בטלפון"}
              subject={`הזמנת מוצר: ${open.name}`}
            />
          ) : null
        }
      >
        {open && (
          <div className="product-detail">
            <span className="product-img">
              <img
                src={open.image ?? cactus.url}
                alt={open.image ? open.name : ""}
                className={open.image ? "" : "placeholder"}
                width="400"
                height="500"
              />
            </span>
            <p className="product-price">
              <bdi>{fmtPrice(open.price)}</bdi>
              {open.category ? <span> · {open.category}</span> : null}
            </p>
            {open.description && <p className="pre">{open.description}</p>}
          </div>
        )}
      </Modal>
    </div>
  );
}
