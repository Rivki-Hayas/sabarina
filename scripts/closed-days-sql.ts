// Prints the seed rows of public.closed_days. Run: bun scripts/closed-days-sql.ts <firstHebrewYear> <lastHebrewYear>
import { holidaysOfHebrewYear } from "../src/lib/holidays";
const [from = 5787, to = 5811] = process.argv.slice(2).map(Number);
const rows = [];
for (let y = from; y <= to; y++)
  for (const h of holidaysOfHebrewYear(y)) rows.push(`('${h.date}','${h.reason}','${h.kind}')`);
console.log(
  `INSERT INTO public.closed_days(date,reason,kind) VALUES\n${rows.join(",\n")}\nON CONFLICT (date) DO NOTHING;`,
);
