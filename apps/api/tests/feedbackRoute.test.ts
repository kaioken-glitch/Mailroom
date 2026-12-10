import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { createFeedbackService } from "../src/modules/feedback/service";
import { createFeedbackRouter } from "../src/routes/feedback";
import { fakeFeedbackStore, fakeIssues, fakeMailer } from "./helpers/feedbackFakes";

function build(o: { mailFails?: boolean; issueFails?: boolean; countToday?: number } = {}) {
  const { store, rows } = fakeFeedbackStore(o.countToday === undefined ? {} : { countToday: o.countToday });
  const mail = fakeMailer(o.mailFails);
  const gh = fakeIssues(o.issueFails);
  const service = createFeedbackService({ store, mailer: mail.mailer, issues: gh.issues, supportTo: "s@in.test", supportFrom: "n@in.test" });
  const router = createFeedbackRouter({ authenticate: (t) => Promise.resolve(t === "good" ? { id: "u1", email: "waka@gmail.com" } : null), service });
  return { app: createApp({ feedbackRouter: router }), rows, ...mail, ...gh };
}

const good = { kind: "bug", message: "The send button does nothing on my phone", idempotencyKey: "fb-key-0001", context: { route: "/compose", theme: "navy" } };
const post = (app: ReturnType<typeof createApp>, body: object, token = "good") =>
  request(app).post("/api/feedback").set("Authorization", `Bearer ${token}`).send(body);

describe("POST /api/feedback", () => {
  it("needs a session", async () => {
    const { app } = build();
    expect((await request(app).post("/api/feedback").send(good)).status).toBe(401);
    expect((await post(app, good, "bad")).status).toBe(401);
  });

  it("saves, delivers and answers with a reference", async () => {
    const { app, sent, created } = build();
    const res = await post(app, good);
    expect(res.status).toBe(201);
    expect((res.body as { ref: string }).ref).toMatch(/^fb_/);
    expect(sent).toHaveLength(1);
    expect(created).toHaveLength(1);
  });

  it("does not tell the browser whether a GitHub issue was opened", async () => {
    const { app } = build();
    expect(Object.keys((await post(app, good)).body as object)).toEqual(["ref"]);
  });

  it("rejects messages that are too short, an unknown kind, or an oversized message", async () => {
    const { app } = build();
    expect((await post(app, { ...good, message: "broken" })).status).toBe(400);
    expect((await post(app, { ...good, kind: "spam" })).status).toBe(400);
    expect((await post(app, { ...good, message: "x".repeat(4001) })).status).toBe(400);
  });

  it("says why when the message is too short", async () => {
    const { app } = build();
    const res = await post(app, { ...good, message: "broken" });
    expect((res.body as { error: string }).error).toMatch(/at least 10/);
  });

  it("answers 429 over the daily limit and 502 when nothing could be delivered", async () => {
    expect((await post(build({ countToday: 10 }).app, good)).status).toBe(429);
    expect((await post(build({ mailFails: true, issueFails: true }).app, good)).status).toBe(502);
  });

  it("is unavailable, not broken, when the server has no feedback setup", async () => {
    const res = await request(createApp({})).post("/api/feedback").send(good);
    expect(res.status).toBe(503);
  });
});
