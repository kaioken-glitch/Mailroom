import { describe, expect, it, vi } from "vitest";
import { createInboundHtmlLookup } from "../src/lib/postmarkMessages";

describe("Postmark inbound HTML lookup", () => {
  it("requests the message details with the server token and returns its HTML", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ HtmlBody: "<p>CTA</p>" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const lookup = createInboundHtmlLookup("server-secret", fetcher);

    await expect(lookup("provider/message-id")).resolves.toBe("<p>CTA</p>");
    const request = fetcher.mock.calls[0];
    expect(request?.[0]).toBe("https://api.postmarkapp.com/messages/inbound/provider%2Fmessage-id/details");
    expect(new Headers(request?.[1]?.headers).get("X-Postmark-Server-Token")).toBe("server-secret");
  });

  it("returns an empty body when Postmark no longer has the message", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 404 }));
    await expect(createInboundHtmlLookup("server-secret", fetcher)("expired-id")).resolves.toBe("");
  });

  it("surfaces Postmark service errors", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 503 }));
    await expect(createInboundHtmlLookup("server-secret", fetcher)("message-id")).rejects.toThrow(
      "Postmark message lookup failed (503)",
    );
  });
});
