# Current work
- [x] Reminder management entry and setup status screen; no sending enabled before prerequisites.
- [ ] Activate appointment reminders 24 hours before each appointment: sabarina.app is connected as the site domain but not yet set up as email sender (waiting for the user to finish the email setup dialog). Customer email field (optional) is in booking + appointments.customer_email. Next: scaffold app emails, reminder template, server fn that (re)schedules/cancels by appointment id with sendAt, call it after book/move/cancel, update reminders screen.
- [x] Manager account r0534164722@gmail.com granted admin.
- [ ] Repository URL: not readable from here; user finds it in project settings → Git.
- [x] Database: treatment detail fields, ordering, multi-range hours, special hours, cancel RPC, realtime.
- [x] Booking flow /booking (+ /book), confirmation, treatment detail popup.
- [x] Sign-in pages, /account (my appointments, cancel, edit, delete).
- [x] Admin: schedule, services, products, hours.
- [x] Product catalogue, privacy, accessibility pages.
- [x] Checks: concurrent booking, guest/customer isolation, admin gate, 360px.
- [ ] Contact by email: waiting for the clinic address (clinic-config `email`); phone is used until then.
- [ ] Automatic emails to customers (confirmation, moved appointment): needs the clinic's own email domain and a customer email field.
Waiting: clinic email address; real service prices/durations and activation; product content; address, owner name, accessibility details.
