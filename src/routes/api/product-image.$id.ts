import { createFileRoute } from "@tanstack/react-router";

/** Public on purpose: guests see the catalogue. Only products shown right now have an image here. */
export const Route = createFileRoute("/api/product-image/$id")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { productImage } = await import("@/lib/product-image.server");
        return productImage(params.id, request.headers.get("if-none-match"));
      },
    },
  },
});
