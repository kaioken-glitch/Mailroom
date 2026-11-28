import { describe, expect, it } from "vitest";
import { buildHeaders, parseIds, replySubject } from "../src/modules/outbound/buildHeaders";

const base = { username: "alex94", replyToken: "abc123def456", domain: "in.test" };

describe("buildHeaders", () => {
  it("wraps bare ids and appends the last message to the chain", () => {
    const h = buildHeaders({ ...base, lastMessageId: "m3@jumia.co.ke", lastReferences: "<m1@jumia.co.ke> m2@jumia.co.ke" });
    expect(h.inReplyTo).toBe("<m3@jumia.co.ke>");
    expect(h.references).toBe("<m1@jumia.co.ke> <m2@jumia.co.ke> <m3@jumia.co.ke>");
  });

  it("does not repeat ids", () => {
    const h = buildHeaders({ ...base, lastMessageId: "<m2@x>", lastReferences: "<m1@x> <m2@x>" });
    expect(h.references).toBe("<m1@x> <m2@x>");
  });

  it("keeps the root and the newest ids when the chain is long", () => {
    const refs = Array.from({ length: 12 }, (_, i) => `<m${i + 1}@x>`).join(" ");
    const h = buildHeaders({ ...base, lastMessageId: "<m13@x>", lastReferences: refs, maxReferences: 4 });
    expect(h.references).toBe("<m1@x> <m11@x> <m12@x> <m13@x>");
  });

  it("works for the first reply with no ids at all", () => {
    const h = buildHeaders({ ...base });
    expect(h.inReplyTo).toBeUndefined();
    expect(h.references).toBeUndefined();
  });

  it("builds a per-thread reply-to address", () => {
    expect(buildHeaders({ ...base }).replyTo).toBe("alex94+abc123def456@in.test");
  });

  it("strips line breaks so a stored id cannot inject headers", () => {
    const h = buildHeaders({ ...base, lastMessageId: "m1@x>\r\nBcc: evil@x.com" });
    expect(h.inReplyTo).not.toMatch(/[\r\n]/);
    expect(parseIds("<a@x>\r\n<b@x>")).toEqual(["<a@x>", "<b@x>"]);
  });
});

describe("replySubject", () => {
  it("adds Re: once", () => {
    expect(replySubject("Refund #4821")).toBe("Re: Refund #4821");
    expect(replySubject("Re: Refund #4821")).toBe("Re: Refund #4821");
    expect(replySubject("RE: hi")).toBe("RE: hi");
  });

  it("handles empty subjects and line breaks", () => {
    expect(replySubject("   ")).toBe("Re: (no subject)");
    expect(replySubject("Hi\r\nBcc: x")).not.toMatch(/[\r\n]/);
  });
});