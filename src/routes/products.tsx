import { createFileRoute, redirect } from "@tanstack/react-router";

/** The catalogue moved to the home page; old links and bookmarks arrive there. */
export const Route = createFileRoute("/products")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { p?: string } =>
    typeof s["p"] === "string" ? { p: s["p"] } : {},
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/", search, hash: "products", replace: true });
  },
});
