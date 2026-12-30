// Home page: the clinic's products glide past, right to left, like a film strip.
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cactus } from "@/components/clinic";
import { Modal } from "@/components/modal";
import { productsQuery } from "@/lib/queries";
import { fmtPrice } from "@/lib/time";

// Cards in one run of the strip: wider than any screen, so the loop never shows a gap.
const RUN = 20;

function Heading() {
  return (
    <div className="section-heading">
      <h2 id="products-title">הסודות הקטנים שלי לעור זוהר</h2>
      <p>המוצרים שאני הכי אוהבת וממליצה עליהם, מחכים לך בקליניקה</p>
    </div>
  );
}

/**
 * The coloured surface of the products floats in every time it is scrolled into view. The section
 * itself never moves and is what gets watched, so the movement cannot retrigger itself at the edge.
 * The hidden state lives in styles.css behind html[data-motion].
 */
function ProductsSurface({ empty, children }: { empty?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) return el.setAttribute("data-float", "");
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e) return;
        // In once a fair part shows; ready to float again only after it has left the screen.
        if (e.intersectionRatio >= 0.15) el.setAttribute("data-float", "");
        else if (!e.isIntersecting) el.removeAttribute("data-float");
      },
      { threshold: [0, 0.15] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section
      ref={ref}
      className={empty ? "ticker-section empty" : "ticker-section"}
      id="products"
      aria-labelledby="products-title"
    >
      <div className="ticker-float">{children}</div>
    </section>
  );
}

/** Moving content needs a way to stop it that also works by touch. */
function PauseButton({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="text-link ticker-pause" onClick={onToggle}>
      {paused ? "המשך התנועה" : "עצירת התנועה"}
    </button>
  );
}

export function ProductsTicker({
  openId,
  onOpen,
  onClose,
}: {
  openId: string | undefined;
  onOpen: (id: string) => void;
  onClose: () => void;
}) {
  const [paused, setPaused] = useState(false);
  const { data: products = [] } = useQuery(productsQuery);
  // Until the clinic adds products the surface holds the heading alone.
  if (!products.length)
    return (
      <ProductsSurface empty>
        <Heading />
      </ProductsSurface>
    );
  // One run of the strip has to be wider than any screen, so a short catalogue repeats.
  const run = Array.from(
    { length: Math.ceil(RUN / products.length) * products.length },
    (_, i) => products[i % products.length]!,
  );
  const open = products.find((p) => p.id === openId) ?? null;
  return (
    <ProductsSurface>
      <Heading />
      <div className={paused ? "ticker paused" : "ticker"}>
        <div className="ticker-track" style={{ "--run": `${run.length * 5}s` } as CSSProperties}>
          {[0, 1].map((copy) => (
            <ul key={copy} className="ticker-run" aria-hidden={copy === 1 || undefined}>
              {run.map((p, i) => {
                // Only the first appearance of a product takes part in keyboard and reader order.
                const extra = copy === 1 || i >= products.length;
                return (
                  <li key={i} aria-hidden={extra || undefined}>
                    <button
                      id={extra ? undefined : `product-${p.id}`}
                      className="ticker-card"
                      tabIndex={extra ? -1 : 0}
                      onClick={() => onOpen(p.id)}
                    >
                      <span className="ticker-img">
                        <img
                          src={p.image ?? cactus.url}
                          alt=""
                          className={p.image ? "" : "placeholder"}
                          width="400"
                          height="500"
                          loading="lazy"
                        />
                      </span>
                      <strong>{p.name}</strong>
                      <bdi>{fmtPrice(p.price)}</bdi>
                    </button>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </div>
      <p className="product-note">המוצרים מוצגים באתר להתרשמות, והמכירה בקליניקה בלבד.</p>
      <PauseButton paused={paused} onToggle={() => setPaused((v) => !v)} />
      <Modal
        open={!!open}
        onOpenChange={(o) => {
          if (!o) onClose();
        }}
        returnFocusId={open ? `product-${open.id}` : undefined}
        title={open?.name ?? ""}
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
            <p className="product-note">נמכר בקליניקה בלבד. המוצרים מוצגים באתר להתרשמות.</p>
          </div>
        )}
      </Modal>
    </ProductsSurface>
  );
}
