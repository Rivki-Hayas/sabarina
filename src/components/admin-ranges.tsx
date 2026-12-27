// The editor of opening ranges, shared by the weekly and the monthly availability views.
import { Plus, Trash2 } from "lucide-react";
import { TimePicker } from "@/components/pickers";
import { toMin } from "@/lib/time";

export type R = { start: string; end: string };
export const hm = (t: string) => t.slice(0, 5);
export function validate(ranges: R[]): string | null {
  const sorted = [...ranges].sort((a, b) => a.start.localeCompare(b.start));
  for (const [i, r] of sorted.entries()) {
    if (!r.start || !r.end || r.end <= r.start)
      return "בכל טווח שעת הסיום צריכה להיות אחרי שעת ההתחלה";
    const prev = sorted[i - 1];
    if (prev && prev.end > r.start) return "יש טווחי שעות חופפים";
  }
  return ranges.length ? null : "הוסיפי טווח שעות אחד לפחות";
}
export const mins = (ranges: R[]) =>
  ranges.map((r) => ({ start: toMin(r.start), end: toMin(r.end) }));

/** A new range starts where the last one ends, so it never overlaps by default. */
const LAST = 23 * 60 + 45;
const lastEnd = (ranges: R[]) => Math.max(0, ...ranges.map((r) => toMin(r.end || "0:0")));
function nextRange(ranges: R[]): R {
  const start = lastEnd(ranges),
    f = (m: number) =>
      `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return { start: f(start), end: f(Math.min(start + 120, LAST)) };
}

export function RangesEditor({
  id,
  ranges,
  onChange,
}: {
  id: string;
  ranges: R[];
  onChange: (r: R[]) => void;
}) {
  return (
    <div className="ranges">
      {ranges.map((r, i) => (
        <div key={i} className="range-row" role="group" aria-label={`טווח ${i + 1}`}>
          <label className="sr-only" htmlFor={`${id}-s${i}`}>
            משעה
          </label>
          <TimePicker
            id={`${id}-s${i}`}
            value={r.start}
            onChange={(v) => onChange(ranges.map((x, j) => (j === i ? { ...x, start: v } : x)))}
          />
          <span aria-hidden="true">עד</span>
          <label className="sr-only" htmlFor={`${id}-e${i}`}>
            עד שעה
          </label>
          <TimePicker
            id={`${id}-e${i}`}
            value={r.end}
            onChange={(v) => onChange(ranges.map((x, j) => (j === i ? { ...x, end: v } : x)))}
          />
          {ranges.length > 1 && (
            <button
              className="icon-btn danger"
              type="button"
              aria-label={`מחיקת טווח ${i + 1}`}
              onClick={() => onChange(ranges.filter((_, j) => j !== i))}
            >
              <Trash2 size={18} />
            </button>
          )}
        </div>
      ))}
      <button
        className="text-link"
        type="button"
        disabled={lastEnd(ranges) >= LAST}
        onClick={() => onChange([...ranges, nextRange(ranges)])}
      >
        <Plus size={16} />
        טווח נוסף (למשל ערב)
      </button>
    </div>
  );
}
