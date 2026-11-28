import { describe, expect, it } from "vitest";
import { createLogMailer } from "../src/modules/outbound/sendReply";

describe("log mailer", () => {
  it("pretends to send and returns a recognisable id", async () => {
    const result = await createLogMailer().send({
      from: "alex94@in.test",
      to: "support@jumia.co.ke",
      subject: "Re: hi",
      textBody: "hello",
      replyTo: "alex94+abc@in.test",
    });
    expect(result.providerMessageId).toMatch(/^dry-run-/);
  });
});