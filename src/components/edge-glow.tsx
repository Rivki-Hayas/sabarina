import { useEffect, useRef } from "react";
import { REDUCED_MOTION } from "@/components/splash";
import { uiScale } from "@/lib/ui-scale";

/** How close to a side, in screen pixels, the mouse wakes its glow. */
const NEAR = 130;

/** A soft gold light on the side of the page the mouse is near. Mouse screens only. */
export function EdgeGlow() {
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const still = window.matchMedia(REDUCED_MOTION).matches;
    let frame = 0;
    let x = 0;
    let y = 0;
    const show = (el: HTMLElement | null, on: boolean) => {
      if (!el) return;
      // With animations off the light only fades, in the middle of the side.
      if (on && !still) el.style.setProperty("--ey", `${Math.round(y / uiScale())}px`);
      el.toggleAttribute("data-on", on);
    };
    const paint = () => {
      frame = 0;
      show(left.current, x < NEAR);
      show(right.current, x > window.innerWidth - NEAR);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      frame ||= requestAnimationFrame(paint);
    };
    const leave = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      show(left.current, false);
      show(right.current, false);
    };
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);
  return (
    <>
      <div ref={left} className="edge-glow left" aria-hidden="true" />
      <div ref={right} className="edge-glow right" aria-hidden="true" />
    </>
  );
}
