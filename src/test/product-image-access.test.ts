import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Check the shipped SQL, not a client-side copy of the access rule.
const migration = readFileSync(
  "drizzle/migrations/0003_restrict_product_image_reads.sql",
  "utf8",
).replace(/\s+/g, " ");

describe("Product image read policy", () => {
  it("replaces the broad read rule and excludes guests", () => {
    expect(migration).toContain("DROP POLICY product_images_read ON storage.objects;");
    expect(migration).toContain("FOR SELECT TO authenticated USING");
    expect(migration).not.toMatch(/TO\s+[^;]*\banon\b/);
  });

  it("requires ownership or verified administration within the product bucket", () => {
    expect(migration).toMatch(
      /USING \( bucket_id = 'product-images' AND \( owner_id = \(SELECT auth\.uid\(\)::text\) OR \(SELECT public\.is_admin\(\)\) \) \)/,
    );
  });
});
