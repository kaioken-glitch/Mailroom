import { describe, expect, it } from "vitest";
import {
  checkRecipient,
  chooseReplyAddress,
  cleanCopies,
  cleanDisplayName,
  extractEmail,
  formatFrom,
  isNoReplyAddress,
} from "../src/modules/outbound/recipient";

describe("extractEmail", () => {
  it("reads plain and named addresses, lower-cased", () => {
    expect(extractEmail("Help@Jumia.co.ke")).toBe("help@jumia.co.ke");
    expect(extractEmail('"Jumia Care" <care@jumia.co.ke>')).toBe("care@jumia.co.ke");
  });
  it("returns null for anything that is not one address", () => {
    for (const bad of ["", null, undefined, "not an email", "a@b", "a@b.com, c@d.com", "<>"]) {
      expect(extractEmail(bad)).toBeNull();
    }
  });
});

describe("isNoReplyAddress", () => {
  it("flags the usual no-reply and bounce mailboxes", () => {
    for (const a of [
      "noreply@x.com",
      "no-reply@x.com",
      "no_reply@x.com",
      "donotreply@x.com",
      "do-not-reply@x.com",
      "NoReply@x.com",
      "noreply+abc@x.com",
      "no-reply-alerts@x.com",
      "mailer-daemon@x.com",
      "postmaster@x.com",
      "bounces@x.com",
      "bounce-1234@x.com",
    ]) {
      expect(isNoReplyAddress(a), a).toBe(true);
    }
  });
  it("does not flag mailboxes people read", () => {
    for (const a of ["support@x.com", "care@x.com", "notifications@github.com", "reply+abc@reply.github.com", "noah@x.com", "norman@x.com", "bouncer@x.com"]) {
      expect(isNoReplyAddress(a), a).toBe(false);
    }
  });
});

describe("chooseReplyAddress", () => {
  it("prefers a real Reply-To over the From address", () => {
    expect(chooseReplyAddress("help@zendesk.example", "noreply@shop.example")).toBe("help@zendesk.example");
  });
  it("falls back to From when there is no Reply-To or it is a no-reply address", () => {
    expect(chooseReplyAddress(null, "care@shop.example")).toBe("care@shop.example");
    expect(chooseReplyAddress("noreply@shop.example", "care@shop.example")).toBe("care@shop.example");
  });
  it("keeps a no-reply From when nothing better exists, so the UI can say so", () => {
    expect(chooseReplyAddress(null, "noreply@shop.example")).toBe("noreply@shop.example");
  });
});

describe("checkRecipient", () => {
  it("accepts a normal address", () => {
    expect(checkRecipient("Care@Shop.example", "in.test")).toEqual({ ok: true, email: "care@shop.example" });
  });
  it("refuses no-reply, own-domain and unusable addresses", () => {
    expect(checkRecipient("noreply@shop.example", "in.test")).toEqual({ ok: false, reason: "no_reply" });
    expect(checkRecipient("alex@in.test", "in.test")).toEqual({ ok: false, reason: "own_domain" });
    expect(checkRecipient("ALEX@IN.TEST", "in.test")).toEqual({ ok: false, reason: "own_domain" });
    expect(checkRecipient("nope", "in.test")).toEqual({ ok: false, reason: "invalid" });
    expect(checkRecipient(null, "in.test")).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("cleanCopies", () => {
  it("lower-cases, removes repeats and anything already in To", () => {
    const r = cleanCopies({ cc: ["A@x.com", "a@x.com", "to@x.com"], bcc: ["b@x.com", "A@X.com"] }, "to@x.com", "in.test");
    expect(r).toEqual({ ok: true, cc: ["a@x.com"], bcc: ["b@x.com"] });
  });
  it("names the first bad address", () => {
    expect(cleanCopies({ cc: ["fine@x.com", "nope"] }, "to@x.com", "in.test")).toEqual({ ok: false, bad: "nope" });
    expect(cleanCopies({ bcc: ["me@in.test"] }, "to@x.com", "in.test")).toEqual({ ok: false, bad: "me@in.test" });
  });
});

describe("From line", () => {
  it("adds a clean display name", () => {
    expect(formatFrom("alex@in.test", "Alex Mwangi")).toBe('"Alex Mwangi" <alex@in.test>');
  });
  it("strips characters that could break the header or impersonate an address", () => {
    expect(cleanDisplayName('Alex "CEO" <boss@bank.com>\r\nBcc: x@y.com')).toBe("Alex CEO boss bank.com Bcc: x y.com");
    expect(formatFrom("alex@in.test", "   ")).toBe("alex@in.test");
    expect(formatFrom("alex@in.test", undefined)).toBe("alex@in.test");
  });
});
