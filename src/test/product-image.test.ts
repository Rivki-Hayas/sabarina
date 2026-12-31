import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  product: { id: "", image_url: "a.webp", is_active: true },
  download: vi.fn(),
}));
vi.mock("@/lib/clinic.server", () => ({
  publicClient: () => ({
    from: () => {
      const want: Record<string, unknown> = {};
      const q = {
        select: () => q,
        eq: (k: string, v: unknown) => ((want[k] = v), q),
        maybeSingle: async () => ({
          data: Object.entries(want).every(([k, v]) => h.product[k as "id"] === v)
            ? h.product
            : null,
          error: null,
        }),
      };
      return q;
    },
  }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { storage: { from: () => ({ download: h.download }) } },
}));

import { productImage } from "@/lib/product-image.server";

const ID = "00000000-0000-4000-8000-000000000001";
beforeEach(() => {
  h.product = { id: ID, image_url: "a.webp", is_active: true };
  h.download
    .mockReset()
    .mockResolvedValue({ data: new Blob(["x"], { type: "image/webp" }), error: null });
});

describe("Product image address", () => {
  it("shows the image of a visible product and has the browser ask again each time", async () => {
    const res = await productImage(ID, null);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-cache");
    expect((await productImage(ID, res.headers.get("etag"))).status).toBe(304);
  });
  it("stops working the moment the product is hidden, also for a browser that saved it", async () => {
    const etag = (await productImage(ID, null)).headers.get("etag");
    h.product.is_active = false;
    h.download.mockClear();
    expect((await productImage(ID, null)).status).toBe(404);
    expect((await productImage(ID, etag)).status).toBe(404);
    expect(h.download).not.toHaveBeenCalled();
  });
});
