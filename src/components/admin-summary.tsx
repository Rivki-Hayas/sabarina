import { useQuery } from "@tanstack/react-query";
import { fetchAppts } from "@/lib/admin";
import { summarize, weekStartOf } from "@/lib/admin-summary";
import { addDays, fmtTime, todayIl, zonedToUtc } from "@/lib/time";

/** Two counters, today and this week, above the calendar. Read-only; shares the appointments cache. */
export function AdminSummary({ onDay }: { onDay: (date: string) => void }) {
  const today = todayIl();
  const start = weekStartOf(today);
  const fromIso = zonedToUtc(start, 0).toISOString(),
    toIso = zonedToUtc(addDays(start, 7), 0).toISOString();
  const q = useQuery({
    queryKey: ["admin", "appts", "summary", start],
    queryFn: () => fetchAppts(fromIso, toIso),
  });
  const s = q.data ? summarize(q.data, today, Date.now()) : null;
  if (q.isError)
    return (
      <p className="day-brief">
        הסיכום לא נטען.
        <button className="text-link" onClick={() => void q.refetch()}>
          לנסות שוב
        </button>
      </p>
    );
  return (
    <div className="day-stats" aria-busy={q.isPending}>
      {s ? (
        <>
          <button type="button" className="day-stat" onClick={() => onDay(today)}>
            <b>{s.todayCount}</b>
            <span>
              <strong>{s.todayCount === 1 ? "תור היום" : "תורים היום"}</strong>
              <small>
                {s.next ? (
                  <>
                    הבא ב־<bdi>{fmtTime(s.next.start_time)}</bdi>, {s.next.customer_name}
                  </>
                ) : (
                  "אין עוד תורים היום"
                )}
              </small>
            </span>
          </button>
          <div className="day-stat">
            <b>{s.weekCount}</b>
            <span>
              <strong>{s.weekCount === 1 ? "תור השבוע" : "תורים השבוע"}</strong>
              <small>{s.weekLeft > 0 ? `עוד ${s.weekLeft} לפנינו` : "אין עוד תורים השבוע"}</small>
            </span>
          </div>
        </>
      ) : (
        <span className="sk sk-line" />
      )}
    </div>
  );
}
