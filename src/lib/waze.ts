/**
 * The clinic's own point as Waze knows it (house 67, HaAmoraim Blvd., Beit Shemesh). With
 * coordinates Waze starts the drive; with words only it may stop at a list of search results.
 */
const CLINIC = { match: /האמוראים\s*67(?!\d).*בית שמש/, ll: "31.70133,34.972343" };

/** Opens Waze (the app on a phone, the live map on a computer) on the way to the address. */
export const wazeLink = (address: string) =>
  `https://waze.com/ul?${
    CLINIC.match.test(address)
      ? `ll=${encodeURIComponent(CLINIC.ll)}`
      : `q=${encodeURIComponent(address)}`
  }&navigate=yes`;
