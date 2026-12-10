import type { IssueDraft } from "./format";

export interface IssueClient {
  create(issue: IssueDraft): Promise<{ number: number; url: string }>;
}

export interface GitHubOptions {
  /** A fine-grained token for the bot account, with Issues: read and write on this one repository. */
  token: string;
  /** "owner/name". */
  repo: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

/** Opens issues through the GitHub REST API. The token never leaves the server. */
export function createGitHubIssueClient({ token, repo, fetchImpl = fetch, timeoutMs = 8000 }: GitHubOptions): IssueClient {
  if (!REPO_PATTERN.test(repo)) throw new Error('GITHUB_REPO must look like "owner/name"');
  return {
    async create(issue) {
      const res = await fetchImpl(`https://api.github.com/repos/${repo}/issues`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json",
          "User-Agent": "mailroom-feedback-bot",
        },
        body: JSON.stringify(issue),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        const detail = (await res.json().catch(() => null)) as { message?: string } | null;
        // Only GitHub's own explanation is kept; the request (which holds the token) is never echoed.
        throw new Error(`GitHub ${res.status}: ${(detail?.message ?? res.statusText).slice(0, 200)}`);
      }
      const data = (await res.json()) as { number?: number; html_url?: string };
      if (typeof data.number !== "number" || typeof data.html_url !== "string") throw new Error("GitHub returned no issue number");
      return { number: data.number, url: data.html_url };
    },
  };
}
