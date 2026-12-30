<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## App architecture
- The site assistant may use the clinic's own Gemini key (GEMINI_API_KEY in Secrets, the owner chose the free tier), outside Lovable's gateway: only to classify a message the rules did not understand (src/lib/bot-ai.ts), never to write an answer. Without the key it is off.
- Use TanStack file routes and shared clinic UI; public reads use server functions and Query loaders, authenticated management relies on database RLS.
- Keep brand tokens in src/styles.css and missing business details in src/lib/clinic-config.ts, to preserve the original supplied identity.
- Signed-in pages live under src/routes/_authenticated (client-only gate); /admin additionally checks is_admin, and management screens read and write through the browser client so RLS is the enforcement point.
- Public service and hours reads go through src/lib/clinic.functions.ts; all clinic time maths goes through src/lib/time.ts (Asia/Jerusalem), never the device time zone.
- Windows opened from public pages are URL search state (`t`, `p`) so the phone back button closes them; use the shared Modal (dialog on desktop, drawer on phones).
- Appointment emails are held with sendAt and reconciled only through syncReminder in src/lib/reminders.server.ts (rule in reminder-plan.ts); call it after every appointment change, so a reminder never outlives its appointment.
- Visitors book only through bookAppointment (src/lib/booking.functions.ts): it verifies Turnstile and the session, then calls book_appointment_verified, which only the service role may execute; never grant a booking function to anon or authenticated, so the human check cannot be bypassed.
- Closed days live in public.closed_days (a row decides the date; no row means Saturday is closed) and are enforced by is_closed_date inside day_windows; client code mirrors it only through isClosedDate/windowsFor in src/lib/time.ts, to keep one rule.
- Clinic details shown on the site come from public.clinic_details through the root loader and useClinic(); clinic-config.ts keeps only the phone and static copy, so the manager edits details without a code change.
- Animation uses the `motion` package and CSS keyframes, on transform, opacity and SVG properties only, gated by prefers-reduced-motion; anything that must start before the app code loads (the opening screen) is CSS switched on by the head script in src/components/splash.tsx.
- The booking treatment and step are URL search state (`service`, `step`) so the phone back button goes back one step; keep new booking steps in the address too.
- Laser is booked only by signed-in customers (enforced in runBooking). Its areas are picked in a window (search state `a`) and written into the appointment notes; their times live in public.service_areas (manager: treatments screen), laserAreas in clinic-config is the fallback list, and src/lib/laser.ts mirrors the database duration rule.
- The CSS class `.reveal` belongs to the scroll animation (site-motion.tsx): never reuse it for anything else.
- Dates and times are picked with DatePicker/TimePicker (src/components/pickers.tsx), never native inputs; Field renders them for type date and time.
- Development mode (public.site_mode) is decided on the server by siteClosedFor (src/lib/site-access.server.ts); the root route shows DevGate instead of the page, and any new public action that writes must call it too, so hiding the screen is never the only guard.

- Sitemap static URLs derive from TanStack route decisions in staticData.sitemap; exclude private subtrees and redirects, so future routes make an explicit indexing choice.
