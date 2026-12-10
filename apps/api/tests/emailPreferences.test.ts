import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { createPostmarkPreferences, type SuppressionClient } from "../src/modules/preferences/emailPreferences";
import { createEmailPreferencesRouter } from "../src/routes/emailPreferences";

function build(reason?: string, verified = true) {
  const list = new Map<string, string>(reason ? [["me@x.com", reason]] : []);
  const client = {
    getSuppressions: () => Promise.resolve({ Suppressions: [...list].map(([EmailAddress, SuppressionReason]) => ({ EmailAddress, SuppressionReason })) }),
    createSuppressions: () => {
      list.set("me@x.com", "ManualSuppression");
      return Promise.resolve({ Suppressions: [{ Status: "Suppressed" }] });
    },
    deleteSuppressions: () => {
      list.delete("me@x.com");
      return Promise.resolve({ Suppressions: [{ Status: "Deleted" }] });
    },
  } as unknown as SuppressionClient;
  const router = createEmailPreferencesRouter({
    authenticate: (t) => Promise.resolve(t === "good" ? { id: "u1", email: "me@x.com", emailVerified: verified } : null),
    preferences: createPostmarkPreferences(client, "broadcast"),
  });
  return createApp({ emailPreferencesRouter: router });
}

const auth = { Authorization: "Bearer good" };
const url = "/api/email-preferences";

describe("/api/email-preferences", () => {
  it("needs a session and a confirmed address", async () => {
    expect((await request(build()).get(url)).status).toBe(401);
    expect((await request(build(undefined, false)).get(url).set(auth)).status).toBe(403);
  });

  it("turns the emails off and on again", async () => {
    const app = build();
    expect((await request(app).get(url).set(auth)).body).toEqual({ subscribed: true, locked: false });
    expect((await request(app).put(url).set(auth).send({ subscribed: false })).body).toEqual({ subscribed: false, locked: false });
    expect((await request(app).put(url).set(auth).send({ subscribed: true })).body).toEqual({ subscribed: true, locked: false });
  });

  it("does not undo a spam complaint", async () => {
    const res = await request(build("SpamComplaint")).put(url).set(auth).send({ subscribed: true });
    expect(res.body).toEqual({ subscribed: false, locked: true });
  });
});
