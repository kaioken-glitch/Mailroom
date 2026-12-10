import { describe, expect, it, vi } from "vitest";
import { createGitHubIssueClient } from "../src/modules/feedback/github";

const draft = { title: "[Bug] x", body: "b", labels: ["bug", "from-app"] };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("GitHub issue client", () => {
  it("posts the issue to the repository with the bot token", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json(201, { number: 7, html_url: "https://github.com/o/r/issues/7" }));
    const client = createGitHubIssueClient({ token: "ghp_secret", repo: "o/r", fetchImpl });
    expect(await client.create(draft)).toEqual({ number: 7, url: "https://github.com/o/r/issues/7" });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.github.com/repos/o/r/issues");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer ghp_secret");
    expect(JSON.parse(init.body as string)).toEqual(draft);
  });

  it("reports GitHub's reason on failure without leaking the token", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json(403, { message: "Resource not accessible by personal access token" }));
    const client = createGitHubIssueClient({ token: "ghp_secret", repo: "o/r", fetchImpl });
    const err = await client.create(draft).catch((e: Error) => e);
    expect((err as Error).message).toBe("GitHub 403: Resource not accessible by personal access token");
    expect((err as Error).message).not.toContain("ghp_secret");
  });

  it("fails when GitHub answers without an issue number", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(json(201, {}));
    await expect(createGitHubIssueClient({ token: "t", repo: "o/r", fetchImpl }).create(draft)).rejects.toThrow(/no issue number/);
  });

  it("refuses a malformed repository name", () => {
    expect(() => createGitHubIssueClient({ token: "t", repo: "not a repo" })).toThrow(/owner\/name/);
    expect(() => createGitHubIssueClient({ token: "t", repo: "a/b/c" })).toThrow();
  });
});
