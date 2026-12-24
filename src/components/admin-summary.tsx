import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, CalendarRange } from "lucide-react";
import { fetchAppts } from "@/lib/admin";
import { summarize, weekStartOf } from "@/lib/admin-summary";
import { addDays, fmtTime, todayIl, zonedToUtc } from "@/lib/time";

const count = (n: number) => (n === 1 ? "תור אחד" : `${n} תורים`);

/** One quiet line for today and this week above the calendar. Read-only; shares the appointments cache. */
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
    <div className="day-brief" aria-busy={q.isPending}>
      {s ? (
        <>
          <button onClick={() => onDay(today)}>
            <CalendarCheck size={18} aria-hidden="true" />
            <strong>היום: {count(s.todayCount)}</strong>
            {s.next && (
              <span>
                הבא ב־<bdi>{fmtTime(s.next.start_time)}</bdi>, {s.next.customer_name}
              </span>
            )}
          </button>
          <p>
            <CalendarRange size={18} aria-hidden="true" />
            <strong>השבוע: {count(s.weekCount)}</strong>
            {s.weekLeft > 0 && <span>עוד {s.weekLeft} לפנינו</span>}
          </p>
        </>
      ) : (
        <span className="sk sk-line" />
      )}
    </div>
  );
}
