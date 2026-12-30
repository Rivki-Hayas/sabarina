/** The four animated medallions of the home page. The motion lives in styles.css (.ri). */
const frame = { viewBox: "0 0 64 64", className: "ri", "aria-hidden": true } as const;
const star = "M0-6C.8-2 2-.8 6 0 2 .8.8 2 0 6-.8 2-2 .8-6 0-2-.8-.8-2 0-6Z";
const heart = "M0 6C-9 0-8-7-4-7c2 0 3.500 1.500 4 3 .5-1.500 2-3 4-3 4 0 5 7-4 13Z";

function Spark({ x, y, s = 1, d = 0 }: { x: number; y: number; s?: number; d?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path className="ri-spark" style={{ animationDelay: `${d}s` }} d={star} />
    </g>
  );
}

export function SuccessIcon() {
  return (
    <svg {...frame}>
      <rect className="ri-bar" x="11" y="40" width="9" height="13" rx="3" />
      <rect className="ri-bar" x="25" y="33" width="9" height="20" rx="3" />
      <rect className="ri-bar" x="39" y="26" width="9" height="27" rx="3" />
      <path className="ri-line" pathLength={1} d="M10 31 24 21l9 6 18-16" />
      <path className="ri-line" pathLength={1} d="M41 11h10v10" />
      <Spark x={17} y={13} d={0.3} />
    </svg>
  );
}

export function ProIcon() {
  return (
    <svg {...frame}>
      <g className="ri-swing">
        <path className="ri-fill" d="M32 13 58 24 32 35 6 24Z" />
        <path className="ri-line" pathLength={1} d="M17 30v12c8 8 22 8 30 0V30" />
        <path className="ri-line" pathLength={1} d="M53 26v16" />
        <circle className="ri-fill" cx="53" cy="45" r="3.500" />
      </g>
      <Spark x={12} y={10} s={0.8} />
      <Spark x={52} y={11} d={1.2} />
    </svg>
  );
}

export function YearsIcon() {
  return (
    <svg {...frame}>
      <circle className="ri-orbit" cx="32" cy="32" r="27" />
      <circle className="ri-line" pathLength={1} cx="32" cy="32" r="20" />
      <text className="ri-num" x="32" y="39.500" textAnchor="middle">
        13
      </text>
      <Spark x={52} y={12} d={0.7} />
    </svg>
  );
}

export function HappyIcon() {
  return (
    <svg {...frame}>
      <g transform="translate(29 37) scale(2.600)">
        <path className="ri-beat" d={heart} />
      </g>
      <g transform="translate(50 20) scale(1.100)">
        <path className="ri-rise" d={heart} />
      </g>
      <g transform="translate(13 19) scale(.8)">
        <path className="ri-rise" style={{ animationDelay: "1.4s" }} d={heart} />
      </g>
      <path className="ri-smile" d="M21 37q8 8 16 0" />
    </svg>
  );
}
