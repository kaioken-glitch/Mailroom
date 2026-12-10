import { describe, expect, it } from "vitest";
import { createFeedbackService, FeedbackDeliveryError, FeedbackLimitError, type FeedbackInput } from "../src/modules/feedback/service";
import { fakeFeedbackStore, fakeIssues, fakeMailer } from "./helpers/feedbackFakes";

const input = (over: Partial<FeedbackInput> = {}): FeedbackInput => ({
  userId: "u1",
  email: "waka@gmail.com",
  kind: "bug",
  message: "The send button does nothing on my phone",
  context: { route: "/compose" },
  idempotencyKey: "fb-key-0001",
  ...over,
});

function setup(o: { mailFails?: boolean; issueFails?: boolean; noGitHub?: boolean; countToday?: number } = {}) {
  const { store, rows } = fakeFeedbackStore(o.countToday === undefined ? {} : { countToday: o.countToday });
  const { mailer, sent } = fakeMailer(o.mailFails);
  const { issues, created } = fakeIssues(o.issueFails);
  const service = createFeedbackService({
    store, mailer, ...(o.noGitHub ? {} : { issues }),
    supportTo: "support@in.test", supportFrom: "noreply@in.test",
  });
  return { service, rows, sent, created };
}

describe("feedback service", () => {
  it("sends a bug to the support inbox and opens a GitHub issue", async () => {
    const { service, sent, created, rows } = setup();
    const r = await service.submit(input());
    expect(r).toMatchObject({ emailed: true, issueOpened: true });
    expect(r.ref).toMatch(/^fb_[0-9a-f]{8}$/);
    expect(created).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: "support@in.test", from: "noreply@in.test", replyTo: "waka@gmail.com" });
    expect(sent[0]?.textBody).toContain("GitHub issue: #41");
    expect([...rows.values()][0]).toMatchObject({ emailStatus: "sent", githubStatus: "created", githubIssueNumber: 41 });
  });

  it("never puts the reporter's address in the GitHub issue", async () => {
    const { service, created } = setup();
    await service.submit(input());
    expect(JSON.stringify(created)).not.toContain("waka@gmail.com");
  });

  it("sends an idea to the inbox only", async () => {
    const { service, sent, created, rows } = setup();
    const r = await service.submit(input({ kind: "idea", message: "Please add an annual plan option" }));
    expect(r).toMatchObject({ emailed: true, issueOpened: false });
    expect(created).toHaveLength(0);
    expect(sent).toHaveLength(1);
    expect([...rows.values()][0]?.githubStatus).toBe("skipped");
  });

  it("opens an issue for other feedback that describes app behaviour", async () => {
    const { service, created } = setup();
    await service.submit(input({ kind: "other", message: "The page is blank after I sign in" }));
    expect(created[0]?.labels).toContain("needs-triage");
  });

  it("goes to the inbox only when no GitHub bot is configured", async () => {
    const { service, sent, created } = setup({ noGitHub: true });
    const r = await service.submit(input());
    expect(r).toMatchObject({ emailed: true, issueOpened: false });
    expect(created).toHaveLength(0);
    expect(sent).toHaveLength(1);
  });

  it("still succeeds when GitHub is down, and remembers the failure", async () => {
    const { service, sent, rows } = setup({ issueFails: true });
    const r = await service.submit(input());
    expect(r).toMatchObject({ emailed: true, issueOpened: false });
    expect(sent).toHaveLength(1);
    const row = [...rows.values()][0];
    expect(row).toMatchObject({ githubStatus: "failed", emailStatus: "sent" });
    expect(row?.lastError).toContain("GitHub 502");
  });

  it("still succeeds when only the email fails but the issue was opened", async () => {
    const { service } = setup({ mailFails: true });
    expect(await service.submit(input())).toMatchObject({ emailed: false, issueOpened: true });
  });

  it("tells the person when nothing could be delivered, so they can try again", async () => {
    const { service, rows } = setup({ mailFails: true, issueFails: true });
    await expect(service.submit(input())).rejects.toBeInstanceOf(FeedbackDeliveryError);
    // The report itself is kept.
    expect(rows.size).toBe(1);
  });

  it("a retry with the same key finishes what failed and does not repeat what worked", async () => {
    const store = fakeFeedbackStore();
    const issues = fakeIssues();
    const failing = fakeMailer(true);
    const first = createFeedbackService({ store: store.store, mailer: failing.mailer, issues: issues.issues, supportTo: "s@in.test", supportFrom: "n@in.test" });
    await first.submit(input());
    expect(issues.created).toHaveLength(1);

    const working = fakeMailer();
    const second = createFeedbackService({ store: store.store, mailer: working.mailer, issues: issues.issues, supportTo: "s@in.test", supportFrom: "n@in.test" });
    const r = await second.submit(input());
    expect(r).toMatchObject({ emailed: true, issueOpened: true });
    expect(issues.created).toHaveLength(1);
    expect(working.sent).toHaveLength(1);
  });

  it("answers a repeat of a delivered report without sending anything again", async () => {
    const { service, sent, created } = setup();
    await service.submit(input());
    const again = await service.submit(input());
    expect(again).toMatchObject({ emailed: true, issueOpened: true });
    expect(sent).toHaveLength(1);
    expect(created).toHaveLength(1);
  });

  it("limits how many reports one person can send in a day", async () => {
    const { service, sent, created } = setup({ countToday: 10 });
    await expect(service.submit(input())).rejects.toBeInstanceOf(FeedbackLimitError);
    expect(sent).toHaveLength(0);
    expect(created).toHaveLength(0);
  });
});
