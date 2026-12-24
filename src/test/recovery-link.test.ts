import { describe, expect, it } from "vitest";
import { readRecoveryHash, recoveryEmailUrl } from "@/lib/recovery-link";

const verify = (back: string, type = "recovery") =>
  `https://x.supabase.co/auth/v1/verify?token=abc123&type=${type}&redirect_to=${encodeURIComponent(back)}`;

describe("recoveryEmailUrl", () => {
  it("points the email at our reset page, on the site the request came from", () => {
    expect(recoveryEmailUrl(verify("https://sabarina.lovable.app/reset-password"))).toBe(
      "https://sabarina.lovable.app/reset-password#token_hash=abc123&type=recovery",
    );
  });
  it("never sends the token to another site, and leaves other links alone", () => {
    for (const url of [
      verify("https://evil.example/reset-password"),
      verify("https://sabarina.app/reset-password", "signup"),
      "https://api.lovable.app/go/xyz",
      "not a url",
    ])
      expect(recoveryEmailUrl(url)).toBe(url);
  });
});

describe("readRecoveryHash", () => {
  it("reads a token, an error, or nothing", () => {
    expect(readRecoveryHash("#token_hash=abc&type=recovery")).toEqual({
      kind: "token",
      token: "abc",
    });
    expect(readRecoveryHash("#error=access_denied&error_code=otp_expired").kind).toBe("error");
    expect(readRecoveryHash("").kind).toBe("none");
    expect(readRecoveryHash("#access_token=a&type=recovery").kind).toBe("none");
  });
});
