import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/book")({
  staticData: { sitemap: false },
  beforeLoad: () => {
    throw redirect({ to: "/booking" });
  },
});
