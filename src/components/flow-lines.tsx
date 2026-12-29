import { Fragment, useEffect, useRef, type ReactNode } from "react";

/**
 * A block whose parts (class "fl") float in line by line, as the lines really fall on this screen,
 * once it scrolls into view. The hidden state lives in styles.css behind html[data-motion], so
 * without motion everything is simply there. Only opacity and translate change: nothing moves around it.
 */
export function FlowLines({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const flow = () => {
      const parts = [...el.querySelectorAll<HTMLElement>(".fl")].map((part) => ({
        part,
        top: part.getBoundingClientRect().top,
      }));
      parts.sort((a, b) => a.top - b.top);
      let line = 0;
      let lineTop = parts[0]?.top ?? 0;
      for (const { part, top } of parts) {
        if (top - lineTop > 8) {
          line += 1;
          lineTop = top;
        }
        part.style.setProperty("--l", String(line));
      }
      el.setAttribute("data-flow", "");
    };
    if (!("IntersectionObserver" in window)) return flow();
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        flow();
        io.disconnect();
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className="flow">
      {children}
    </div>
  );
}

/** A sentence split into words that FlowLines can gather into lines; screen readers get it whole. */
export function FlowWords({ text }: { text: string }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, i) => (
          <Fragment key={i}>
            <span className="fl">{word}</span>{" "}
          </Fragment>
        ))}
      </span>
    </>
  );
}
