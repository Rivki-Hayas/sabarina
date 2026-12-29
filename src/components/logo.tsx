// The logo as real shapes with real text on it: the designer's outlines are what is seen, and see-through
// letters lie exactly over them, so the name and tagline can be marked and copied letter by letter.
import { useId, type ClipboardEvent, type MouseEvent } from "react";
import { DISC_PATH, LETTERING_PATH, NAME_LETTERS, TAGLINE_LETTERS } from "@/components/logo-shapes";

export const LOGO_LABEL = "סברינה, קוסמטיקה פרא רפואית";

/** full: symbol, name and tagline. wordmark: name and tagline. name: the name alone. symbol: the gold circle. */
/** Each letter is its own element, so a plain copy would put one letter per line. */
function copyAsWords(e: ClipboardEvent<SVGSVGElement>) {
  const marked = window.getSelection();
  if (!marked || !e.currentTarget.contains(marked.anchorNode)) return;
  if (!e.currentTarget.contains(marked.focusNode)) return;
  e.clipboardData.setData(
    "text/plain",
    marked
      .toString()
      .replace(/\n/g, "")
      .replace(/\u00a0/g, " "),
  );
  e.preventDefault();
}

type Part = "full" | "wordmark" | "name" | "symbol";

/**
 * Widens each letter's box to meet its neighbours halfway, so a marked word is one unbroken band.
 * The letters are see-through, so only the highlight is affected.
 */
function joined(letters: [string, number, number][]): [string, number, number][] {
  const order = [...letters].sort((a, b) => a[1] - b[1]);
  const edges = order.map(([, x], i) => {
    const left = order[i - 1];
    return left ? (left[1] + left[2] + x) / 2 : x;
  });
  const last = order[order.length - 1];
  edges.push(last ? last[1] + last[2] : 0);
  return letters.map((l) => {
    const i = order.indexOf(l);
    // Two units of overlap hide the hairline between neighbouring boxes.
    return [l[0], edges[i] ?? l[1], (edges[i + 1] ?? l[1]) - (edges[i] ?? l[1]) + 2];
  });
}
const NAME = joined(NAME_LETTERS);
const TAGLINE = joined(TAGLINE_LETTERS);

const HEIGHT: Record<Part, number> = { full: 1635, wordmark: 485, name: 310, symbol: 1635 };

export function Logo({
  part = "wordmark",
  label = LOGO_LABEL,
  className = "",
  width,
  height,
  paint = true,
  text = true,
  lettering,
}: {
  part?: Part;
  /** Spoken name; an empty one hides the drawing from screen readers. */
  label?: string;
  className?: string;
  width?: number;
  height?: number;
  /** The opening screen paints the lettering in pieces and lays the text over them once. */
  paint?: boolean;
  text?: boolean;
  /** Id of a lettering shape already in the page, drawn by reference instead of repeated. */
  lettering?: string;
}) {
  const id = useId().replace(/\W/g, "");
  const letters = part !== "symbol";
  return (
    <svg
      className={`logo-svg ${className}`}
      viewBox={`0 0 1920 ${HEIGHT[part]}`}
      width={width}
      height={height}
      onCopy={copyAsWords}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <defs>
        <linearGradient
          id={`${id}-disc`}
          gradientUnits="userSpaceOnUse"
          x1="661"
          y1="878"
          x2="1252"
          y2="172"
        >
          <stop offset="0" className="disc-from" />
          <stop offset="1" className="disc-to" />
        </linearGradient>
        <linearGradient
          id={`${id}-ink`}
          gradientUnits="userSpaceOnUse"
          x1="1325"
          y1="-273"
          x2="631"
          y2="558"
        >
          <stop offset="0" stopColor="rgb(176 130 45)" />
          <stop offset="0.5" stopColor="rgb(155 114 42)" />
          <stop offset="1" stopColor="rgb(136 99 39)" />
        </linearGradient>
      </defs>
      {(part === "full" || part === "symbol") && <path d={DISC_PATH} fill={`url(#${id}-disc)`} />}
      {letters && (
        <g transform={part === "full" ? "translate(0 1150)" : undefined}>
          {text && (
            <>
              {NAME.map(([letter, x, w], i) => (
                <text
                  key={i}
                  x={x}
                  y="271"
                  fontSize="255"
                  textLength={w}
                  lengthAdjust="spacingAndGlyphs"
                >
                  {letter}
                </text>
              ))}
              {part !== "name" && (
                <text
                  x="1849"
                  y="271"
                  fontSize="255"
                  textLength={1}
                  lengthAdjust="spacingAndGlyphs"
                >
                  {"\u00a0"}
                </text>
              )}
              {part !== "name" &&
                TAGLINE.map(([letter, x, w], i) => (
                  <text
                    key={i}
                    x={x}
                    y="406"
                    fontSize="60"
                    textLength={w}
                    lengthAdjust="spacingAndGlyphs"
                  >
                    {letter === " " ? "\u00a0" : letter}
                  </text>
                ))}
            </>
          )}
          {/* Drawn after the text, so the highlight of a marked letter sits behind it. */}
          {paint &&
            (lettering ? (
              <use href={`#${lettering}`} fill={`url(#${id}-ink)`} />
            ) : (
              <path d={LETTERING_PATH} fill={`url(#${id}-ink)`} />
            ))}
        </g>
      )}
    </svg>
  );
}

/** For a link around the logo: dragging over it marks letters instead of dragging or following the link. */
export const selectableLink = {
  draggable: false,
  onClick: (e: MouseEvent<HTMLElement>) => {
    const marked = window.getSelection();
    if (marked && !marked.isCollapsed && e.currentTarget.contains(marked.anchorNode)) {
      e.preventDefault();
    }
  },
};
