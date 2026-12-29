import type { ComponentType } from 'react'
import { template as accessApproved } from './access-approved'
import { template as accessRequest } from './access-request'
import { template as appointmentReminder } from './appointment-reminder'
import { template as appointmentUpdate } from './appointment-update'
import { template as bookingConfirmation } from './booking-confirmation'
import { template as clinicNotice } from './clinic-notice'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'access-approved': accessApproved,
  'access-request': accessRequest,
  'appointment-reminder': appointmentReminder,
  'appointment-update': appointmentUpdate,
  'booking-confirmation': bookingConfirmation,
  'clinic-notice': clinicNotice,
}
