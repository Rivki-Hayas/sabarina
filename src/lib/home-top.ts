/**
 * Runs in <head>: reloading the home page opens it at its top. The router saves the scroll position
 * for a reload (and leaves the browser to restore it too), so the page would open further down.
 * Back and forward, and every other page, keep their place.
 */
export const homeTopBootScript =
  "(function(){try{var n=performance.getEntriesByType('navigation')[0];if(location.pathname!=='/'||!n||n.type!=='reload')return;history.scrollRestoration='manual';if(location.hash)history.replaceState(history.state,'',location.pathname+location.search);var k='tsr-scroll-restoration-v1_3',s=JSON.parse(sessionStorage.getItem(k)||'{}'),h=history.state&&history.state.__TSR_key;if(h)delete s[h];delete s[location.href];sessionStorage.setItem(k,JSON.stringify(s))}catch(e){}})()";

/**
 * The router hands scrolling back to the browser as a page is left, and the browser then keeps that
 * choice for the reload. On the home page take it back. Call after the router started, so this
 * listener runs after the router's own. Back and forward still keep their place, by the router.
 */
export function holdHomeReload(): () => void {
  const hold = () => {
    if (location.pathname === "/") history.scrollRestoration = "manual";
  };
  window.addEventListener("pagehide", hold);
  return () => window.removeEventListener("pagehide", hold);
}
