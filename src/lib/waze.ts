/** Opens Waze (the app on a phone, the live map on a computer) on the way to the address. */
export const wazeLink = (address: string) =>
  `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`;
