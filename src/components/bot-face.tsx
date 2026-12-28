/** The assistant's winking face: kept for moments that went well. */
export const WinkFace = () => (
  <svg className="wink-face" viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="31" fill="var(--gold-deep)" />
    <circle cx="22" cy="25" r="4" fill="var(--white)" />
    <g fill="none" stroke="var(--white)" strokeWidth="4" strokeLinecap="round">
      <path d="M36 26q6-6 12 0" />
      <path d="M18 39q14 14 28 0" />
    </g>
  </svg>
);

/** A thumbs-up in the same brown-gold, shown as a reaction on the visitor's message. */
export const ThumbUp = () => (
  <svg className="thumb-up" viewBox="0 0 24 24" role="img" aria-label="אהבתי">
    <rect x="2" y="10" width="4.5" height="11" rx="1.4" fill="var(--gold)" />
    <path
      fill="var(--gold-deep)"
      d="M8 10.4 12 3.2c.3-.6.9-.9 1.5-.8 1.2.2 2 1.3 1.8 2.5L14.6 9h4.6c1.5 0 2.6 1.4 2.3 2.8l-1.6 7.4c-.2 1.1-1.2 1.8-2.3 1.8H9.4c-.8 0-1.4-.6-1.4-1.4z"
    />
  </svg>
);
