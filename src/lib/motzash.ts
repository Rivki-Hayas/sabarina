// The end of Shabbat in Beit Shemesh by Rabbeinu Tam, from the sun's position (the standard NOAA formulas).
// The clinic follows the "Itim LaBinah" calendar. Which of its Rabbeinu Tam methods is the printed one is not
// confirmed, so the later of the two common ones is used. Compare with the printed calendar, and if the site is
// early, raise EXTRA_MINUTES. Change the same numbers in docs/motzash-guard.sql.

/** First method: the sun this far below the horizon (72 minutes after sunset at the equinox). */
export const RT_DEGREES = 16.1;
/** Second method: this many clock minutes after sunset, as seen from the height of the town. */
export const RT_MINUTES = 72;
/** Added to the end of Shabbat, to close a gap with the printed calendar. */
export const EXTRA_MINUTES = 0;
/** Appointments open this long after Shabbat ends. */
export const AFTER_SHABBAT_MINUTES = 60;
const LAT = 31.73072;
const LON = 34.99293;
const HEIGHT_KM = 0.282;

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** The instant (epoch ms) at which the evening sun reaches `zenith` degrees from straight overhead on `date`. */
function eveningSun(date: string, zenith: number): number {
  const midnight = Date.parse(`${date}T00:00:00Z`);
  let minutes = 16 * 60; // first guess, UTC; the second pass uses the sun's position at the answer
  for (let pass = 0; pass < 2; pass++) {
    const t = (midnight / 86400000 + 2440587.5 + minutes / 1440 - 2451545) / 36525;
    const l0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
    const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
    const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
    const c =
      Math.sin(rad(m)) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
      Math.sin(rad(2 * m)) * (0.019993 - 0.000101 * t) +
      Math.sin(rad(3 * m)) * 0.000289;
    const omega = 125.04 - 1934.136 * t;
    const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin(rad(omega));
    const eps =
      23 +
      (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 +
      0.00256 * Math.cos(rad(omega));
    const decl = Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lambda)));
    const y = Math.tan(rad(eps) / 2) ** 2;
    const eqTime =
      4 *
      deg(
        y * Math.sin(2 * rad(l0)) -
          2 * e * Math.sin(rad(m)) +
          4 * e * y * Math.sin(rad(m)) * Math.cos(2 * rad(l0)) -
          0.5 * y * y * Math.sin(4 * rad(l0)) -
          1.25 * e * e * Math.sin(2 * rad(m)),
      );
    const hourAngle = deg(
      Math.acos(
        Math.cos(rad(zenith)) / (Math.cos(rad(LAT)) * Math.cos(decl)) -
          Math.tan(rad(LAT)) * Math.tan(decl),
      ),
    );
    minutes = 720 - 4 * (LON - hourAngle) - eqTime;
  }
  return midnight + Math.round(minutes * 60) * 1000;
}

/** When Shabbat ends on `date` (epoch ms): the later of the two methods. */
export function shabbatEndUtc(date: string): number {
  // Sunset from the town's height: the sun's upper edge, refraction, and the dip of the horizon.
  const sunset = eveningSun(date, 90.833 + deg(Math.acos(6356.9 / (6356.9 + HEIGHT_KM))));
  const later = Math.max(eveningSun(date, 90 + RT_DEGREES), sunset + RT_MINUTES * 60000);
  return later + EXTRA_MINUTES * 60000;
}
