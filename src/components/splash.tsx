import { animate } from 'motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import logo from '@/assets/clinic-logo.png.asset.json';
import wordmark from '@/assets/wordmark-full.png.asset.json';

export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/** Runs in <head> before first paint: a page load that lands on the home page shows the opening screen. */
export const splashBootScript =
  "(function(){try{var d=document.documentElement;if(location.pathname==='/'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.dataset.splash='on';addEventListener('click',function(){d.dataset.splashSkip='1'},{once:true,capture:true})}}catch(e){}})()";

const EASE = [0.65, 0, 0.35, 1] as const;

/**
 * Pen strokes that follow the cactus lines of the original logo, in logo pixels (1920 wide).
 * The cactus is see-through in the artwork, so a gold patch sits behind it and these strokes
 * erase the patch: the original lines appear as if drawn, and nothing is redrawn.
 */
const STROKES = [
  { id: 'arm-l', w: 48, d: 'M 868 668 L 868 440 C 868 400 850 392 828 392 C 800 392 795 420 795 450 L 793 580 C 793 660 815 705 850 705 C 872 705 882 692 892 680' },
  { id: 'trunk', w: 50, d: 'M 893 842 L 893 320 C 893 265 925 250 957 250 C 992 250 1009 285 1009 320 L 1009 842' },
  { id: 'arm-r', w: 48, d: 'M 1043 664 L 1045 530 C 1047 480 1060 465 1082 465 C 1110 465 1115 495 1115 525 L 1116 590 C 1116 660 1095 705 1060 705 C 1040 705 1030 695 1016 678' },
  { id: 'leaf', w: 46, d: 'M 928 300 C 905 380 925 560 898 672' },
  { id: 'vein', w: 26, d: 'M 976 318 L 978 682' },
] as const;

/**
 * Opening screen shown on every entry to the home page. The gold circle floats in, the cactus
 * inside it is drawn line by line, then the name and the tagline float in; CSS starts all of it
 * at first paint, so it never waits for the app code. Afterwards the name glides into the header.
 */
export function Splash() {
  const [gone, setGone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const leaving = useRef(false);

  const finish = useCallback(() => {
    document.documentElement.dataset['splash'] = 'off';
    setGone(true);
  }, []);

  const leave = useCallback(async (skip: boolean) => {
    const el = root.current;
    if (leaving.current || !el) return;
    leaving.current = true;
    const word = el.querySelector<HTMLElement>('.splash-word');
    const target = document.querySelector<HTMLElement>('.brand-mark');
    const from = word?.getBoundingClientRect();
    const to = target?.getBoundingClientRect();
    try {
      if (skip || !word || !from || !to || !to.width || !from.width) {
        await animate(el, { opacity: 0 }, { duration: 0.2, ease: 'easeOut' });
      } else {
        const fade = el.querySelectorAll('.splash-bg, .splash-cactus, .splash-skip, .word-shadow');
        await Promise.all([
          animate(fade, { opacity: 0 }, { duration: 0.45, ease: 'easeOut' }),
          animate(word, { x: to.left - from.left, y: to.top - from.top, scale: to.width / from.width }, { duration: 0.55, ease: EASE }),
        ]);
      }
    } finally {
      finish();
    }
  }, [finish]);

  useEffect(() => {
    const el = root.current;
    if (document.documentElement.dataset['splash'] !== 'on' || !el) { setGone(true); return; }
    let live = true;
    // A tap that arrived before the app code was ready still skips.
    if (document.documentElement.dataset['splashSkip']) { void leave(true); return; }
    const steps = Array.from(el.querySelectorAll('.splash-anim')).flatMap((c) => c.getAnimations());
    void Promise.all(steps.map((a) => a.finished)).then(() => { if (live) void leave(false); }, () => undefined);
    const skip = () => void leave(true);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') skip(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', skip, { passive: true, once: true });
    return () => { live = false; window.removeEventListener('keydown', onKey); window.removeEventListener('scroll', skip); };
  }, [leave]);

  if (gone) return null;
  return (
    <div ref={root} className="splash" onClick={() => void leave(true)}>
      <div className="splash-bg" />
      <div className="splash-logo" role="img" aria-label="סברינה, קוסמטיקה פרא רפואית">
        <div className="splash-cactus splash-anim">
          <span className="splash-shadow" />
          <svg className="splash-plug" viewBox="0 0 1920 1150" aria-hidden="true">
            <defs>
              <linearGradient id="splash-gold" gradientUnits="userSpaceOnUse" x1="661" y1="878" x2="1252" y2="172">
                <stop offset="0" className="disc-from" /><stop offset="1" className="disc-to" />
              </linearGradient>
              <mask id="splash-draw" maskUnits="userSpaceOnUse" x="0" y="0" width="1920" height="1150">
                <rect width="1920" height="1150" fill="#fff" />
                {STROKES.map((s) => <path key={s.id} className={`splash-anim splash-stroke stroke-${s.id}`} d={s.d} pathLength={1} strokeWidth={s.w} fill="none" stroke="#000" strokeLinejoin="round" />)}
              </mask>
            </defs>
            <rect x="770" y="225" width="370" height="630" fill="url(#splash-gold)" mask="url(#splash-draw)" />
          </svg>
          <img src={logo.url} alt="" width="1920" height="1635" fetchPriority="high" />
        </div>
        <div className="splash-word">
          {(['name', 'sub'] as const).map((part) => (
            <div key={part} className={`splash-anim word-part part-${part}`}>
              <img className="word-shadow" src={wordmark.url} alt="" width="1920" height="485" />
              <img src={wordmark.url} alt="" width="1920" height="485" />
            </div>
          ))}
        </div>
      </div>
      <button type="button" className="splash-skip">דלגי</button>
    </div>
  );
}
