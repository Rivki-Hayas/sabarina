import { describe, expect, it } from "vitest";
import { wazeLink } from "@/lib/waze";

describe("wazeLink", () => {
  it("navigates to the clinic's own point", () => {
    expect(wazeLink("שדרות האמוראים 67 רמת בית שמש ד'3")).toBe(
      "https://waze.com/ul?ll=31.70133%2C34.972343&navigate=yes",
    );
  });
  it("searches by words for any other address", () => {
    expect(wazeLink("שדרות האמוראים 670 בית שמש")).toContain("ul?q=");
  });
});
