import { z } from "zod";

/** Shape of the JSON Postmark POSTs to an inbound webhook. Only the fields we use. */
const address = z.object({
  Email: z.string(),
  Name: z.string().nullish(),
  MailboxHash: z.string().nullish(),
});

export const postmarkInbound = z.object({
  MessageID: z.string().min(1),
  FromFull: address.nullish(),
  From: z.string().nullish(),
  /** The Reply-To address, when the sender set one. */
  ReplyTo: z.string().nullish(),
  OriginalRecipient: z.string().nullish(),
  ToFull: z.array(address).default([]),
  MailboxHash: z.string().nullish(),
  Subject: z.string().nullish(),
  Date: z.string().nullish(),
  TextBody: z.string().nullish(),
  HtmlBody: z.string().nullish(),
  StrippedTextReply: z.string().nullish(),
  Headers: z.array(z.object({ Name: z.string(), Value: z.string() })).default([]),
  Attachments: z
    .array(z.object({ Name: z.string(), ContentType: z.string(), ContentLength: z.number() }))
    .default([]),
});

export type PostmarkInbound = z.infer<typeof postmarkInbound>;
