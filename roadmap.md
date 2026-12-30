# Current work
- [x] Google Search Console: verification tag and sitemap live on sabarina.app; Google verified ownership, added property and accepted sitemap submission (29 Dec 2026).
- [x] Development mode (asked 29 Dec): entrance screen for visitors, access requests, switch in the management area.
- [ ] Development mode: apply docs/lovable-dev-mode.md in Lovable, then Publish.
## Design and system upgrade (owner approves each stage before the next)
- [x] Stage 1: opening screen (circle, name and tagline float in with a soft shadow; cactus drawn line by line; plays on every home-page entry; skip; off for reduced motion). Waiting for owner approval.
- [x] Stage 1 refinements asked 22 Dec: logo stays on the main screen and settles gently into the regular logo; glow; letters one by one; site floats in through its texts, buttons and top menu.
- [x] Stage 2: approved; home page and menu motion, solid darker gold buttons with white lettering, no white sweep.
- [x] Stage 3: booking motion (progress bar, step slide, clear day/time selection, drawn check and opening summary card). Tests and simulated browser booking passed at desktop/360px/reduced motion; real services remain inactive. Approved.
- [x] Stage 4: management polish (even spacing, today/week summary cards on the schedule, calm loading and designed empty states). Checked with simulated data at desktop/360px/reduced motion. Waiting for owner approval before stage 5.
- [x] Stage 5a: Shabbat/festival closing in the database + manager list with open/close + flagged appointments.
- [x] Stage 5b: booking only through the server (public booking function removed), Turnstile verification built; IP rate limit declined by owner.
- [ ] Stage 5b: Turnstile keys (TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY) - owner has no Cloudflare account yet; explained how to get them, request the two secrets when she is ready. Until then the human check is off. When on, add Cloudflare to the privacy page.
- [x] Stage 5c: sender domain Active and daily job scheduled (checked 23 Dec); reminders screen shows last run and failures.
- [x] Stage 5d: clinic details screen.
- [x] Stage 5e: tests for holidays, overlaps and bypass attempts; lint fixes in a separate commit.
- [ ] Publish needed: the published site still calls the removed booking function, so online booking there fails until the owner publishes.
- [x] All emails in Hebrew, sender name "Sabarina" in English: reminder and sign-in emails (confirmation, password reset, others).
- [x] Animation fixes (asked 23 Dec, done 24 Dec in code): opening screen only on the first home-page entry per visit (sessionStorage), not when returning from another page; booking content visible immediately on first load, step animation only between steps; opening including its exit about 2 seconds.
- [x] 24 Dec (pushed from local): phone back button in booking, compact treatment list, +972 phones, opening hours and contact on home, confirmation email, signed /manage link to view or cancel, clinic notice emails (needs clinic email), setup reminder for the manager, legal pages without placeholders.
- [ ] Needs Publish, then one real booking to confirm the emails arrive.
## Earlier
- [x] Reminder management entry and setup status screen; no sending enabled before prerequisites.
- [x] Appointment reminders 24 hours before: template, hold/cancel on book, move and cancel, daily catch-up job, management screen.
- [ ] Reminders: sender is Active; confirm one real held email after publish.
- [x] Manager account r0534164722@gmail.com granted admin.
- [ ] Repository URL: not readable from here; user finds it in project settings → Git.
- [x] Database: treatment detail fields, ordering, multi-range hours, special hours, cancel RPC, realtime.
- [x] Booking flow /booking (+ /book), confirmation, treatment detail popup.
- [x] Sign-in pages, /account (my appointments, cancel, edit, delete).
- [x] Admin: schedule, services, products, hours.
- [x] Product catalogue, privacy, accessibility pages.
- [x] Checks: concurrent booking, guest/customer isolation, admin gate, 360px.
- [x] Contact by email: the manager enters the address on the clinic details screen; phone is used until then.
- [ ] Other automatic emails (booking confirmation, moved appointment): not requested yet; sender and customer email field exist.
Waiting: clinic email address; real service prices/durations and activation; product content; address, owner name, accessibility details.
