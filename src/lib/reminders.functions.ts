import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { syncReminder } from './reminders.server';

// Open to guests on purpose (a guest books without an account): the caller supplies only an appointment id,
// and the recipient, content and time all come from the stored appointment.
export const syncAppointmentReminder = createServerFn({ method: 'POST' })
  .inputValidator((d) => z.object({ appointmentId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => ({ result: await syncReminder(data.appointmentId) }));
