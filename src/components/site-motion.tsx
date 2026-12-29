import { useEffect, useLayoutEffect, useRef } from "react";

const REDUCED = "(prefers-reduced-motion: reduce)";
/** Public cards that lean towards the mouse pointer. */
const TILT = ".booking .service-card,.product-card,.treatment-circle";

/**
 * Site-wide motion that needs the scroll position: the header narrows once the page is scrolled
 * (html data-scrolled), the marble of the home screen drifts slower than the page, and every
 * element with class "reveal" rises into view once (data-in). The hidden state lives in
 * styles.css behind html[data-motion], which the head script sets only when motion is allowed.
 */
export function SiteMotion() {
  useEffect(() => {
    (window as unknown as { __rv?: boolean }).__rv = true;
    const html = document.documentElement;
    const still = window.matchMedia(REDUCED).matches;
    // On a slow connection the app can start after the head script has given up and switched motion
    // off (splash.tsx). Switch it back on: what is already on screen stays put, the rest floats in.
    if (!still && !html.dataset["motion"]) {
      document.querySelectorAll(".reveal, .site-footer, .flow").forEach((el) => {
        if (el.getBoundingClientRect().top < window.innerHeight)
          el.setAttribute(el.classList.contains("flow") ? "data-flow" : "data-in", "");
      });
      html.dataset["motion"] = "1";
    }
    let frame = 0;
    const run = () => {
      frame = 0;
      const y = window.scrollY;
      html.toggleAttribute("data-scrolled", y > 24);
      if (still || y > 1200) return;
      const marble = document.querySelector<HTMLElement>(".hero>.marble-bg");
      if (marble) marble.style.translate = `0 ${Math.min(120, Math.round(y * 0.2))}px`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(run);
    };
    run();
    window.addEventListener("scroll", onScroll, { passive: true });

    let tilted: HTMLElement | null = null;
    const level = () => {
      tilted?.style.removeProperty("--rx");
      tilted?.style.removeProperty("--ry");
      tilted = null;
    };
    const lean = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>(TILT) : null;
      if (el !== tilted) level();
      if (!el) return;
      tilted = el;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty("--rx", `${(-y * 9).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${(x * 9).toFixed(2)}deg`);
    };
    const mouse = !still && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (mouse) window.addEventListener("pointermove", lean, { passive: true });

    const show = (el: Element) => el.setAttribute("data-in", "");
    const io =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            (entries) =>
              entries.forEach((e) => {
                if (e.isIntersecting) {
                  show(e.target);
                  io?.unobserve(e.target);
                }
              }),
            { rootMargin: "0px 0px -6% 0px", threshold: 0.1 },
          )
        : null;
    let scanFrame = 0;
    const scan = () => {
      scanFrame = 0;
      document
        .querySelectorAll(".reveal:not([data-in])")
        .forEach((el) => (io ? io.observe(el) : show(el)));
    };
    scan();
    const mo = new MutationObserver(() => {
      if (!scanFrame) scanFrame = requestAnimationFrame(scan);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", lean);
      level();
      io?.disconnect();
      mo.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(scanFrame);
    };
  }, []);
  return null;
}

/** The gold line of a menu: one element that slides under (or over) the link of the current page. */
export function NavLine({ path }: { path: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const nav = el?.parentElement;
    if (!el || !nav) return;
    const place = () => {
      const a = nav.querySelector<HTMLElement>("a.active:not(.booking-nav)");
      if (!a || !a.offsetWidth) {
        el.style.opacity = "0";
        return 0;
      }
      el.style.translate = `${a.offsetLeft + a.offsetWidth / 2 - el.offsetWidth / 2}px 0`;
      // The line stretches to the width of the chosen link (a little over half of it in the phone menu).
      const grow =
        (a.offsetWidth * (nav.classList.contains("mobile-nav") ? 0.55 : 1)) / el.offsetWidth;
      el.style.scale = `${grow} 1`;
      el.style.opacity = "1";
      return grow;
    };
    const grow = place();
    // Choosing a page: the line starts short under the new link and grows to its width.
    if (grow && el.hasAttribute("data-ready") && !window.matchMedia(REDUCED).matches) {
      el.animate([{ scale: "0.25 1" }, { scale: `${grow} 1` }], {
        duration: 620,
        delay: 120,
        easing: "cubic-bezier(.22,1,.36,1)",
        fill: "backwards",
      });
    }
    // The first placement must not slide in from the corner.
    const ready = requestAnimationFrame(() => el.setAttribute("data-ready", ""));
    const ro = new ResizeObserver(place);
    ro.observe(nav);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(ready);
    };
  }, [path]);
  return <span ref={ref} className="nav-line" aria-hidden="true" />;
}

/** A gold line that draws the frame of a card when the card is hovered, focused or pressed. */
export function FrameLine({ round }: { round?: boolean }) {
  return round ? (
    <svg className="frame-line round" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="48.5" pathLength={1} />
    </svg>
  ) : (
    <svg className="frame-line" aria-hidden="true">
      <rect width="100%" height="100%" rx="6" pathLength={1} />
    </svg>
  );
}
