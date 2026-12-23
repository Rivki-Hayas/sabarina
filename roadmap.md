# Current work
## Design and system upgrade (owner approves each stage before the next)
- [x] Stage 1: opening screen (circle, name and tagline float in with a soft shadow; cactus drawn line by line; plays on every home-page entry; skip; off for reduced motion). Waiting for owner approval.
- [x] Stage 1 refinements asked 22 Dec: logo stays on the main screen and settles gently into the regular logo; glow; letters one by one; site floats in through its texts, buttons and top menu.
- [x] Stage 2: approved; home page and menu motion, solid darker gold buttons with white lettering, no white sweep.
- [x] Stage 3: booking motion (progress bar, step slide, clear day/time selection, drawn check and opening summary card). Tests and simulated browser booking passed at desktop/360px/reduced motion; real services remain inactive. Approved.
- [x] Stage 4: management polish (even spacing, today/week summary cards on the schedule, calm loading and designed empty states). Checked with simulated data at desktop/360px/reduced motion. Waiting for owner approval before stage 5.
- [ ] Stage 5: system (Shabbat/holiday closing enforced in database + admin list; Turnstile + server-side booking + revoke direct book_appointment + IP rate limit; reminder run status and failures in admin; clinic details screen; lint fixes separately; tests for holidays, overlaps, bypass attempt).
## Earlier
- [x] Reminder management entry and setup status screen; no sending enabled before prerequisites.
- [x] Appointment reminders 24 hours before: template, hold/cancel on book, move and cancel, daily catch-up job, management screen.
- [ ] Reminders: confirm one real held email once sabarina.app sender verification is Active (was still verifying), then publish.
- [x] Manager account r0534164722@gmail.com granted admin.
- [ ] Repository URL: not readable from here; user finds it in project settings → Git.
- [x] Database: treatment detail fields, ordering, multi-range hours, special hours, cancel RPC, realtime.
- [x] Booking flow /booking (+ /book), confirmation, treatment detail popup.
- [x] Sign-in pages, /account (my appointments, cancel, edit, delete).
- [x] Admin: schedule, services, products, hours.
- [x] Product catalogue, privacy, accessibility pages.
- [x] Checks: concurrent booking, guest/customer isolation, admin gate, 360px.
- [ ] Contact by email: waiting for the clinic address (clinic-config `email`); phone is used until then.
- [ ] Other automatic emails (booking confirmation, moved appointment): not requested yet; sender and customer email field exist.
Waiting: clinic email address; real service prices/durations and activation; product content; address, owner name, accessibility details.
