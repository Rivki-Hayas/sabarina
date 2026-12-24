import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, CalendarRange } from "lucide-react";
import { fetchAppts } from "@/lib/admin";
import { summarize, weekStartOf } from "@/lib/admin-summary";
import { addDays, fmtDay, fmtDayShort, fmtTime, todayIl, zonedToUtc } from "@/lib/time";

const LETTERS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
const count = (n: number) => (n === 1 ? "תור אחד" : `${n} תורים`);

/** Today and this-week cards at the top of the schedule. Read-only; shares the appointments cache, so new bookings update it. */
export function AdminSummary({
  selected,
  onDay,
}: {
  selected: string;
  onDay: (date: string) => void;
}) {
  const today = todayIl();
  const start = weekStartOf(today);
  const fromIso = zonedToUtc(start, 0).toISOString(),
    toIso = zonedToUtc(addDays(start, 7), 0).toISOString();
  const q = useQuery({
    queryKey: ["admin", "appts", "summary", start],
    queryFn: () => fetchAppts(fromIso, toIso),
  });
  const s = q.data ? summarize(q.data, today, Date.now()) : null;
  const retry = (
    <button className="text-link" onClick={() => void q.refetch()}>
      לנסות שוב
    </button>
  );
  return (
    <div className="summary-cards" aria-busy={q.isPending}>
      <section className="summary-card" aria-labelledby="sum-today">
        <span className="summary-icon" aria-hidden="true">
          <CalendarCheck size={22} />
        </span>
        <div className="summary-body">
          <h2 id="sum-today">
            היום <small>{fmtDay(today)}</small>
          </h2>
          {s ? (
            <>
              <p className="summary-num">{count(s.todayCount)}</p>
              <p className="summary-line">
                {s.next ? (
                  <>
                    התור הבא: <bdi>{fmtTime(s.next.start_time)}</bdi> · {s.next.customer_name}
                    {s.next.services?.name ? ` · ${s.next.services.name}` : ""}
                  </>
                ) : s.todayCount ? (
                  "כל התורים של היום הסתיימו."
                ) : (
                  "אין תורים היום."
                )}
              </p>
            </>
          ) : q.isError ? (
            <p className="summary-line">הסיכום לא נטען. {retry}</p>
          ) : (
            <>
              <span className="sk sk-num" />
              <span className="sk sk-line" />
            </>
          )}
        </div>
        <button className="text-link summary-go" onClick={() => onDay(today)}>
          ללוח של היום
        </button>
      </section>
      <section className="summary-card" aria-labelledby="sum-week">
        <span className="summary-icon" aria-hidden="true">
          <CalendarRange size={22} />
        </span>
        <div className="summary-body">
          <h2 id="sum-week">
            השבוע{" "}
            <small>
              {fmtDayShort(start)} – {fmtDayShort(addDays(start, 6))}
            </small>
          </h2>
          {s ? (
            <>
              <p className="summary-num">{count(s.weekCount)}</p>
              <p className="summary-line">
                {s.weekCount
                  ? s.weekLeft
                    ? `מתוכם עוד ${s.weekLeft} לפנינו.`
                    : "כל התורים של השבוע הסתיימו."
                  : "אין תורים השבוע."}
              </p>
            </>
          ) : q.isError ? (
            <p className="summary-line">הסיכום לא נטען. {retry}</p>
          ) : (
            <>
              <span className="sk sk-num" />
              <span className="sk sk-line" />
            </>
          )}
        </div>
        <div className="week-dots" role="group" aria-label="מעבר ליום בשבוע">
          {Array.from({ length: 7 }, (_, i) => {
            const date = addDays(start, i);
            const n = s?.days[i]?.count;
            return (
              <button
                key={date}
                className={`${date === today ? "today" : ""} ${n ? "busy" : ""}`}
                aria-pressed={date === selected}
                aria-label={`${fmtDay(date)}${n === undefined ? "" : `, ${n ? count(n) : "אין תורים"}`}`}
                onClick={() => onDay(date)}
              >
                <span>{LETTERS[i]}</span>
                <strong>{n ?? "·"}</strong>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
