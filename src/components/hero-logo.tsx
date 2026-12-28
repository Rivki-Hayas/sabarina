// The home-screen logo: a glow that follows the mouse, and the cactus lines draw themselves again on hover.
import { uiScale } from "@/lib/ui-scale";
import { useRef, useState, type PointerEvent } from "react";
import { logo } from "@/components/clinic";
import { REDUCED_MOTION, STROKES } from "@/components/splash";

export function HeroLogo() {
  const wrap = useRef<HTMLSpanElement>(null);
  const [drawing, setDrawing] = useState(0);

  const follow = (e: PointerEvent) => {
    const el = wrap.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty(
      "--gx",
      `${Math.round(((e.clientX - r.left - r.width / 2) / uiScale()) * 0.55)}px`,
    );
    el.style.setProperty(
      "--gy",
      `${Math.round(((e.clientY - r.top - r.height / 2) / uiScale()) * 0.55)}px`,
    );
  };
  const enter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || window.matchMedia(REDUCED_MOTION).matches) return;
    follow(e);
    setDrawing((n) => n + 1);
  };

  return (
    <span ref={wrap} className="hero-logo-wrap" onPointerEnter={enter} onPointerMove={follow}>
      <span className="logo-glow" />
      <img
        className="hero-logo"
        src={logo.url}
        alt="סברינה, קוסמטיקה פרא רפואית"
        width="370"
        height="315"
      />
      {drawing > 0 && (
        // Gold covers the cactus lines only, and the pen strokes erase it, so the lines appear drawn.
        <svg key={drawing} className="hero-redraw" viewBox="0 0 1920 1635" aria-hidden="true">
          <defs>
            <linearGradient
              id="hero-gold"
              gradientUnits="userSpaceOnUse"
              x1="661"
              y1="878"
              x2="1252"
              y2="172"
            >
              <stop offset="0" className="disc-from" />
              <stop offset="1" className="disc-to" />
            </linearGradient>
            <mask id="hero-draw" maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1635">
              <rect width="1920" height="1635" fill="#fff" />
              {STROKES.map((s) => (
                <path
                  key={s.id}
                  className={`splash-stroke stroke-${s.id}`}
                  d={s.d}
                  pathLength={1}
                  strokeWidth={s.w + 8}
                  fill="none"
                  stroke="#000"
                  strokeLinejoin="round"
                />
              ))}
            </mask>
          </defs>
          <g mask="url(#hero-draw)" fill="none" stroke="url(#hero-gold)" strokeLinejoin="round">
            {STROKES.map((s) => (
              <path key={s.id} d={s.d} strokeWidth={s.w} />
            ))}
          </g>
        </svg>
      )}
    </span>
  );
}
