import { z } from "zod";

const inboundDetails = z.object({ HtmlBody: z.string().nullish() });

export function createInboundHtmlLookup(serverToken: string, fetcher: typeof fetch = fetch) {
  return async (messageId: string): Promise<string | null> => {
    const response = await fetcher(
      `https://api.postmarkapp.com/messages/inbound/${encodeURIComponent(messageId)}/details`,
      {
        headers: {
          Accept: "application/json",
          "X-Postmark-Server-Token": serverToken,
        },
        signal: AbortSignal.timeout(7000),
      },
    );

    if (response.status === 404) return "";
    if (!response.ok) throw new Error(`Postmark message lookup failed (${response.status})`);
    const result = inboundDetails.safeParse(await response.json());
    if (!result.success) throw new Error("Postmark returned an unexpected inbound message response");
    return result.data.HtmlBody?.trim() ?? "";
  };
}
