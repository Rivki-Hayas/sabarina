/** Animated icons of the information page, drawn like the home page medallions (.ri in styles.css). */
const frame = { viewBox: "0 0 64 64", className: "ri", "aria-hidden": true } as const;
const star = "M0-6C.8-2 2-.8 6 0 2 .8.8 2 0 6-.8 2-2 .8-6 0-2-.8-.8-2 0-6Z";

function Spark({ x, y, s = 1, d = 0 }: { x: number; y: number; s?: number; d?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path className="ri-spark" style={{ animationDelay: `${d}s` }} d={star} />
    </g>
  );
}

export function CalendarIcon() {
  return (
    <svg {...frame}>
      <rect className="ri-line" pathLength={1} x="11" y="15" width="42" height="39" rx="8" />
      <path className="ri-line" pathLength={1} d="M11 27h42M22 9v11M42 9v11" />
      <path className="ri-line" pathLength={1} d="m23 40 6 6 12-12" />
    </svg>
  );
}

export function LaserIcon() {
  return (
    <svg {...frame}>
      <path className="ri-line" pathLength={1} d="M10 54 34 30" />
      <path className="ri-line" pathLength={1} d="m30 26 8 8" />
      <Spark x={42} y={20} s={1.9} />
      <Spark x={22} y={15} s={0.9} d={0.7} />
      <Spark x={50} y={42} s={1.1} d={1.3} />
    </svg>
  );
}

export function FaceIcon() {
  return (
    <svg {...frame}>
      <path
        className="ri-line"
        pathLength={1}
        d="M32 10c13 0 19 9 19 20 0 14-10 25-19 25S13 44 13 30c0-11 6-20 19-20Z"
      />
      <path className="ri-line" pathLength={1} d="M21 31q4 3 8 0M35 31q4 3 8 0M26 43q6 4 12 0" />
      <Spark x={53} y={11} d={0.4} />
      <Spark x={9} y={50} s={0.8} d={1.4} />
    </svg>
  );
}

export function BrowIcon() {
  return (
    <svg {...frame}>
      <path className="ri-line" pathLength={1} d="M10 23q20-15 44-2" />
      <path className="ri-line" pathLength={1} d="M13 39q19-14 38 0-19 14-38 0Z" />
      <circle className="ri-beat" cx="32" cy="39" r="6" />
      <Spark x={52} y={52} s={0.9} d={0.8} />
    </svg>
  );
}

export function MoleIcon() {
  return (
    <svg {...frame}>
      <g className="ri-swing">
        <circle className="ri-line" pathLength={1} cx="28" cy="28" r="17" />
        <path className="ri-line" pathLength={1} d="m41 41 13 13" />
      </g>
      <circle className="ri-beat" cx="28" cy="28" r="4.5" />
    </svg>
  );
}
