import { animate } from "motion";
import { useCallback, useEffect, useRef, useState } from "react";
import logo from "@/assets/clinic-logo.png.asset.json";
import wordmark from "@/assets/wordmark-full.png.asset.json";

export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** Runs in <head> before first paint: allows scroll reveals (data-motion, withdrawn if the app code never starts) and shows the opening screen on a home-page load. */
export const splashBootScript =
  "(function(){try{var d=document.documentElement;if(!matchMedia('(prefers-reduced-motion: reduce)').matches){d.dataset.motion='1';setTimeout(function(){if(!window.__rv){delete d.dataset.motion;d.dataset.splash='off'}},6000);if(location.pathname==='/'&&!sessionStorage.getItem('sbrn-splash')){sessionStorage.setItem('sbrn-splash','1');d.dataset.splash='on';addEventListener('click',function(){d.dataset.splashSkip='1'},{once:true,capture:true})}}}catch(e){}})()";

const EASE = [0.65, 0, 0.35, 1] as const;

/** Edges between the letters of the name and the words of the tagline, in % of the artwork width. */
const LETTER_EDGES = [0, 14.48, 27.6, 39.9, 53.02, 66.41, 71.82, 83.46, 100] as const;
const WORD_EDGES = [0, 40.5, 52, 100] as const;
/** One slice of the wordmark artwork per letter (left to right) and per tagline word (right to left, as Hebrew reads). */
const PIECES = [
  ...Array.from({ length: 8 }, (_, i) => ({
    key: `l${i}`,
    clip: `inset(0 ${100 - (LETTER_EDGES[i + 1] ?? 100)}% 36% ${LETTER_EDGES[i] ?? 0}%)`,
    delay: 900 + i * 70,
  })),
  ...Array.from({ length: 3 }, (_, i) => ({
    key: `w${i}`,
    clip: `inset(64% ${100 - (WORD_EDGES[i + 1] ?? 100)}% 0 ${WORD_EDGES[i] ?? 0}%)`,
    delay: 1500 + (2 - i) * 110,
  })),
];

/**
 * Pen strokes that follow the cactus lines of the original logo, in logo pixels (1920 wide).
 * The cactus is see-through in the artwork, so a gold patch sits behind it and these strokes
 * erase the patch: the original lines appear as if drawn, and nothing is redrawn.
 */
export const STROKES = [
  {
    id: "arm-l",
    w: 48,
    d: "M 868 668 L 868 440 C 868 400 850 392 828 392 C 800 392 795 420 795 450 L 793 580 C 793 660 815 705 850 705 C 872 705 882 692 892 680",
  },
  {
    id: "trunk",
    w: 50,
    d: "M 893 842 L 893 320 C 893 265 925 250 957 250 C 992 250 1009 285 1009 320 L 1009 842",
  },
  {
    id: "arm-r",
    w: 48,
    d: "M 1043 664 L 1045 530 C 1047 480 1060 465 1082 465 C 1110 465 1115 495 1115 525 L 1116 590 C 1116 660 1095 705 1060 705 C 1040 705 1030 695 1016 678",
  },
  { id: "leaf", w: 46, d: "M 928 300 C 905 380 925 560 898 672" },
  { id: "vein", w: 26, d: "M 976 318 L 978 682" },
] as const;

/** The logo being drawn: the gold circle floats in, the cactus lines appear, then the letters. All in CSS. */
export function SplashLogo({ id = "splash" }: { id?: string }) {
  return (
    <div className="splash-logo" role="img" aria-label="סברינה, קוסמטיקה פרא רפואית">
      <div className="splash-cactus splash-anim">
        <span className="splash-glow" />
        <span className="splash-ring splash-anim" />
        <span className="splash-ring second splash-anim" />
        <svg className="splash-plug" viewBox="0 0 1920 1150" aria-hidden="true">
          <defs>
            <linearGradient
              id={`${id}-gold`}
              gradientUnits="userSpaceOnUse"
              x1="661"
              y1="878"
              x2="1252"
              y2="172"
            >
              <stop offset="0" className="disc-from" />
              <stop offset="1" className="disc-to" />
            </linearGradient>
            <mask
              id={`${id}-draw`}
              maskUnits="userSpaceOnUse"
              x="0"
              y="0"
              width="1920"
              height="1150"
            >
              <rect width="1920" height="1150" fill="#fff" />
              {STROKES.map((s) => (
                <path
                  key={s.id}
                  className={`splash-anim splash-stroke stroke-${s.id}`}
                  d={s.d}
                  pathLength={1}
                  strokeWidth={s.w}
                  fill="none"
                  stroke="#000"
                  strokeLinejoin="round"
                />
              ))}
            </mask>
          </defs>
          {/* White behind the see-through cactus, so the drawn lines are white and not tinted by the glow. */}
          <rect x="770" y="225" width="370" height="630" fill="#fff" />
          <rect
            x="770"
            y="225"
            width="370"
            height="630"
            fill={`url(#${id}-gold)`}
            mask={`url(#${id}-draw)`}
          />
        </svg>
        <img src={logo.url} alt="" width="1920" height="1635" fetchPriority="high" />
      </div>
      <div className="splash-word">
        {PIECES.map((p) => (
          <img
            key={p.key}
            className="splash-anim word-piece"
            style={{ clipPath: p.clip, animationDelay: `${p.delay}ms` }}
            src={wordmark.url}
            alt=""
            width="1920"
            height="485"
          />
        ))}
        {/* A band of light that crosses the letters once they are in place. */}
        <span
          className="word-shine"
          style={{ maskImage: `url(${wordmark.url})`, WebkitMaskImage: `url(${wordmark.url})` }}
        >
          <i className="splash-anim" />
        </span>
      </div>
    </div>
  );
}

/**
 * Opening screen shown on the first entry to the home page in a visit, about three and a half seconds with its exit. The gold circle floats in with a glow,
 * the cactus inside it is drawn line by line, the letters of the name arrive one by one and the
 * tagline word by word; CSS starts all of it at first paint, so it never waits for the app code.
 * Afterwards the logo settles onto the logo of the home screen while the site floats in beneath
 * (html data-splash goes on -> out -> off; the site's entrance in styles.css keys off it).
 */
export function Splash() {
  const [gone, setGone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);

  const finish = useCallback(() => {
    document.documentElement.dataset["splash"] = "off";
    setGone(true);
  }, []);

  const leave = useCallback(
    async (skip: boolean) => {
      const el = root.current;
      if (leaving.current || !el) return;
      leaving.current = true;
      document.documentElement.dataset["splash"] = "out";
      const word = el.querySelector<HTMLElement>(".splash-logo");
      const target = document.querySelector<HTMLElement>(".hero-logo");
      const from = word?.getBoundingClientRect();
      const to = target?.getBoundingClientRect();
      try {
        if (skip || !word || !from || !to || !to.width || !from.width) {
          await animate(el, { opacity: 0 }, { duration: 0.2, ease: "easeOut" });
        } else {
          const fade = el.querySelectorAll(
            ".splash-bg, .splash-skip, .splash-glow, .splash-ring, .splash-dust, .word-shine",
          );
          await Promise.all([
            animate(fade, { opacity: 0 }, { duration: 0.9, ease: "easeInOut" }),
            animate(
              word,
              { x: to.left - from.left, y: to.top - from.top, scale: to.width / from.width },
              { duration: 0.95, ease: EASE },
            ),
          ]);
        }
      } finally {
        finish();
      }
    },
    [finish],
  );

  useEffect(() => {
    const el = root.current;
    if (document.documentElement.dataset["splash"] !== "on" || !el) {
      setGone(true);
      return;
    }
    let live = true;
    // A tap that arrived before the app code was ready still skips.
    if (document.documentElement.dataset["splashSkip"]) {
      void leave(true);
      return;
    }
    const steps = Array.from(el.querySelectorAll(".splash-anim")).flatMap((c) => c.getAnimations());
    void Promise.all(steps.map((a) => a.finished)).then(
      () => {
        if (live) void leave(false);
      },
      () => undefined,
    );
    const skip = () => void leave(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", skip, { passive: true, once: true });
    return () => {
      live = false;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", skip);
    };
  }, [leave]);

  if (gone) return null;
  return (
    <div ref={root} className="splash" onClick={() => void leave(true)}>
      <div className="splash-bg" />
      <div className="splash-dust" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <span
            key={i}
            style={{
              left: `${(i * 37 + 7) % 100}%`,
              top: `${(i * 53 + 30) % 90}%`,
              animationDelay: `${(i % 6) * 180}ms`,
              scale: `${0.5 + (i % 4) * 0.3}`,
            }}
          />
        ))}
      </div>
      <SplashLogo />
      <button type="button" className="splash-skip">
        דלגי
      </button>
    </div>
  );
}
