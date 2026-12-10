import { describe, expect, it } from "vitest";
import {
  buildIssue,
  buildSupportMail,
  fenced,
  looksLikeAppFeedback,
  refFor,
  shouldOpenIssue,
  titleFrom,
  type FeedbackReport,
} from "../src/modules/feedback/format";

const report = (over: Partial<FeedbackReport> = {}): FeedbackReport => ({
  id: "0a1b2c3d-1111-4222-8333-444455556666",
  kind: "bug",
  message: "The Send button does nothing on my phone.\nI tapped it five times.",
  context: { route: "/ticket/:id", theme: "navy", style: "clean", viewport: "390x780", target: "web", platform: "Android", userAgent: "Chrome/130" },
  ...over,
});

describe("shouldOpenIssue", () => {
  it("always opens one for bugs and UI/UX, never for ideas", () => {
    expect(shouldOpenIssue("bug", "x")).toBe(true);
    expect(shouldOpenIssue("ux", "x")).toBe(true);
    expect(shouldOpenIssue("idea", "the button is broken")).toBe(false);
  });
  it("opens one for other feedback only when it describes app behaviour", () => {
    expect(shouldOpenIssue("other", "The page is blank after I log in")).toBe(true);
    expect(shouldOpenIssue("other", "The layout is cut off on mobile")).toBe(true);
    expect(shouldOpenIssue("other", "Thanks, I love this! Do you plan an annual plan?")).toBe(false);
    expect(shouldOpenIssue("other", "How do I change my username?")).toBe(false);
  });
});

describe("looksLikeAppFeedback", () => {
  it("recognises crashes, loading problems and visual problems", () => {
    for (const m of ["It crashed", "doesn't load", "won't open", "can't click anything", "text is too small", "dark mode is broken"]) {
      expect(looksLikeAppFeedback(m), m).toBe(true);
    }
  });
});

describe("titleFrom", () => {
  it("uses the first line, adds the kind, and strips @mentions", () => {
    expect(titleFrom("ux", "@octocat the menu overlaps\nmore")).toBe("[UI/UX] octocat the menu overlaps");
  });
  it("shortens long titles", () => {
    const t = titleFrom("bug", "a".repeat(200));
    expect(t.length).toBeLessThanOrEqual(80);
    expect(t.endsWith("…")).toBe(true);
  });
});

describe("fenced", () => {
  it("uses a fence longer than any backticks inside", () => {
    expect(fenced("hi").startsWith("```text\nhi\n```")).toBe(true);
    const f = fenced("code: ```js\nx\n```");
    expect(f.startsWith("````text")).toBe(true);
    expect(f.endsWith("````")).toBe(true);
  });
});

describe("buildIssue", () => {
  it("labels by kind, always adds from-app, and carries the reference", () => {
    expect(buildIssue(report()).labels).toEqual(["bug", "from-app"]);
    expect(buildIssue(report({ kind: "ux" })).labels).toEqual(["ux", "from-app"]);
    expect(buildIssue(report({ kind: "other" })).labels).toEqual(["needs-triage", "from-app"]);
    expect(buildIssue(report()).body).toContain(refFor(report().id));
  });
  it("puts the person's words in a code block so they cannot ping people or link issues", () => {
    const issue = buildIssue(report({ message: "Hey @torvalds see #1 and fix https://evil.example it" }));
    const block = issue.body.split("```text")[1] ?? "";
    expect(block).toContain("@torvalds");
    // Everything the person wrote is inside the fence, none of it in the surrounding markdown.
    const outside = issue.body.replace(/```text[\s\S]*?\n```/, "");
    expect(outside).not.toContain("@torvalds");
    expect(outside).not.toContain("evil.example");
  });
  it("includes the page and device details but nothing that identifies the person", () => {
    const body = buildIssue(report()).body;
    expect(body).toContain("/ticket/:id");
    expect(body).toContain("navy (clean)");
    expect(body).not.toMatch(/@gmail|user_id|email/i);
  });
  it("keeps odd context values from breaking the table", () => {
    const body = buildIssue(report({ context: { route: "a|b`c\nd<script>" } })).body;
    expect(body).toContain("| Page | a b c d script |");
  });
});

describe("buildSupportMail", () => {
  it("carries the full message, the reference, the reporter and the issue number", () => {
    const m = buildSupportMail(report(), "waka@gmail.com", 42);
    expect(m.subject).toBe("[Mailroom Bug] The Send button does nothing on my phone.");
    expect(m.textBody).toContain("I tapped it five times.");
    expect(m.textBody).toContain(refFor(report().id));
    expect(m.textBody).toContain("From: waka@gmail.com");
    expect(m.textBody).toContain("GitHub issue: #42");
  });
  it("copes with no reporter address and no issue", () => {
    const m = buildSupportMail(report(), undefined);
    expect(m.textBody).toContain("From: unknown");
    expect(m.textBody).not.toContain("GitHub issue");
  });
});
