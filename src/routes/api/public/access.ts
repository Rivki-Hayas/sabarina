// The entry link from the approval email: a valid pass becomes a cookie, then the home page.
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/access")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { readPass } = await import("@/lib/site-pass");
        const { givePass, isApprovedEmail } = await import("@/lib/site-access.server");
        const pass = await readPass(new URL(request.url).searchParams.get("pass") ?? "");
        if (pass?.kind === "e" && (await isApprovedEmail(pass.subject))) await givePass(pass);
        return new Response(null, {
          status: 303,
          headers: { location: "/", "cache-control": "no-store", "referrer-policy": "no-referrer" },
        });
      },
    },
  },
});
