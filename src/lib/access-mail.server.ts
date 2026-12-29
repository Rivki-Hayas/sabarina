import { sendTemplateEmail } from "@/lib/email-templates/send-email";
import { clinicConfig } from "./clinic-config";
import { signPass } from "./site-pass";

/** Tells the owner that someone asked to see the site. */
export async function sendAccessRequest(to: string, name: string, email: string): Promise<void> {
  await sendTemplateEmail("access-request", to, {
    templateData: { name, email, adminUrl: `${clinicConfig.siteUrl}/admin/access` },
    idempotencyKey: `access-request-${email}-${Math.floor(Date.now() / 3_600_000)}`,
    essential: true,
  });
}

/** The approved visitor's personal entry link, good for 30 days. */
export async function sendAccessLink(email: string): Promise<void> {
  const pass = await signPass({ kind: "e", subject: email }, 30 * 86400);
  await sendTemplateEmail("access-approved", email, {
    templateData: {
      entryUrl: `${clinicConfig.siteUrl}/api/public/access?pass=${encodeURIComponent(pass)}`,
    },
    idempotencyKey: `access-approved-${email}-${Date.now()}`,
    essential: true,
  });
}
