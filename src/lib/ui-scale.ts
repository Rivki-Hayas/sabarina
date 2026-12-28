/**
 * Tablets and computers show the whole site at 80% (styles.css). Pointer positions and
 * getBoundingClientRect are in screen pixels, while CSS lengths are in the page's own pixels:
 * divide by this before writing a measured distance back into a style.
 */
export const uiScale = () => Number(getComputedStyle(document.documentElement).zoom) || 1;
