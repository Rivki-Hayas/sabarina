import { animate } from 'motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import logo from '@/assets/clinic-logo.png.asset.json';
import wordmark from '@/assets/wordmark-full.png.asset.json';

/** Runs in <head> before first paint: decides whether this page load shows the opening screen. */
export const splashBootScript =
  "(function(){try{var d=document.documentElement;if(location.pathname==='/'&&!sessionStorage.getItem('sabarina-splash')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.dataset.splash='on';sessionStorage.setItem('sabarina-splash','1');addEventListener('click',function(){d.dataset.splashSkip='1'},{once:true,capture:true})}}catch(e){}})()";

const EASE = [0.65, 0, 0.35, 1] as const;

/**
 * Opening screen for the first home-page load of a visit. The original logo artwork is
 * uncovered in order (cactus, name, tagline) by CSS that starts at first paint, so it never
 * waits for the app code; afterwards the name glides into its place in the header.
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
        const fade = el.querySelectorAll('.splash-bg, .splash-cactus, .splash-skip');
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
    const reveals = Array.from(el.querySelectorAll('.splash-cover')).flatMap((c) => c.getAnimations());
    void Promise.all(reveals.map((a) => a.finished)).then(() => { if (live) void leave(false); }, () => undefined);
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
        <div className="splash-cactus">
          <img src={logo.url} alt="" width="1920" height="1635" fetchPriority="high" />
          <i className="splash-cover cover-cactus" />
        </div>
        <div className="splash-word">
          <img src={wordmark.url} alt="" width="1920" height="485" />
          <i className="splash-cover cover-name" />
          <i className="splash-cover cover-sub" />
        </div>
      </div>
      <button type="button" className="splash-skip">דלגי</button>
    </div>
  );
}
