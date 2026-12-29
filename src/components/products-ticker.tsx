// Home page: the clinic's products glide past, right to left, like a film strip.
import { useQuery } from "@tanstack/react-query";
import { useState, type CSSProperties } from "react";
import { cactus, ContactButton } from "@/components/clinic";
import { Modal } from "@/components/modal";
import { useClinic } from "@/hooks/use-clinic";
import { productsQuery } from "@/lib/queries";
import { fmtPrice } from "@/lib/time";

// Cards in one run of the strip: wider than any screen, so the loop never shows a gap.
const RUN = 20;

function Heading() {
  return (
    <div className="section-heading reveal">
      <h2 id="products-title">הסודות הקטנים שלי לעור זוהר</h2>
      <p>המוצרים שאני הכי אוהבת וממליצה עליהם, מחכים לך בקליניקה</p>
    </div>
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

/** Until the clinic adds products: soft shapes in their place, moving the same way. Nothing to read or press. */
function ComingProducts() {
  const [paused, setPaused] = useState(false);
  return (
    <section className="ticker-section" id="products" aria-labelledby="products-title">
      <Heading />
      <div className={paused ? "ticker coming paused" : "ticker coming"} aria-hidden="true">
        <div className="ticker-track" style={{ "--run": `${RUN * 5}s` } as CSSProperties}>
          {[0, 1].map((copy) => (
            <ul key={copy} className="ticker-run" aria-hidden={copy === 1 || undefined}>
              {Array.from({ length: RUN }, (_, i) => (
                <li key={i}>
                  <span className="ticker-ghost">
                    <i />
                  </span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <PauseButton paused={paused} onToggle={() => setPaused((v) => !v)} />
    </section>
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
  const clinic = useClinic();
  const [paused, setPaused] = useState(false);
  const { data: products = [] } = useQuery(productsQuery);
  if (!products.length) return <ComingProducts />;
  // One run of the strip has to be wider than any screen, so a short catalogue repeats.
  const run = Array.from(
    { length: Math.ceil(RUN / products.length) * products.length },
    (_, i) => products[i % products.length]!,
  );
  const open = products.find((p) => p.id === openId) ?? null;
  return (
    <section className="ticker-section" id="products" aria-labelledby="products-title">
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
      <PauseButton paused={paused} onToggle={() => setPaused((v) => !v)} />
      <Modal
        open={!!open}
        onOpenChange={(o) => {
          if (!o) onClose();
        }}
        returnFocusId={open ? `product-${open.id}` : undefined}
        title={open?.name ?? ""}
        footer={
          open ? (
            <ContactButton
              className="primary wide"
              label={clinic.email ? "להזמנה במייל" : "להזמנה בטלפון"}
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
    </section>
  );
}
