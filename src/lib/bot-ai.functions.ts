import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { classify } from "./bot-ai";
import { siteClosedFor } from "./site-access.server";

// Off until the clinic saves GEMINI_API_KEY in Lovable's Secrets. The key stays on the server.
const PER_MINUTE = 10;
let recent: number[] = [];

export const botAiEnabled = createServerFn({ method: "GET" }).handler(
  async () => !!process.env["GEMINI_API_KEY"],
);

export const understand = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ message: z.string().trim().min(1).max(200) }).parse(d))
  .handler(async ({ data }): Promise<string | null> => {
    const key = process.env["GEMINI_API_KEY"];
    if (!key) return null;
    if (await siteClosedFor(getRequestHeader("authorization"))) return null;
    // A ceiling, so one visitor cannot use up the day's free quota in a moment.
    const now = Date.now();
    recent = recent.filter((at) => now - at < 60_000);
    if (recent.length >= PER_MINUTE) return null;
    recent.push(now);
    return classify(data.message, key, process.env["GEMINI_MODEL"] || undefined);
  });
