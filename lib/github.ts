const githubOwner = process.env.GITHUB_REPO_OWNER ?? "";
const githubRepo = process.env.GITHUB_REPO_NAME ?? "";

export type GithubCommit = {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
};

export type GithubPullRequest = {
  id: number;
  number: number;
  title: string;
  state: "open" | "closed";
  author: string;
  url: string;
  createdAt: string;
  updatedAt: string;
  mergedAt?: string | null;
};

export type GithubCommitChange = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch?: string;
};

export type GithubCommitDetails = GithubCommit & {
  stats?: { total: number; additions: number; deletions: number };
  files: GithubCommitChange[];
};

export type GithubRepo = {
  id: number;
  fullName: string;
  name: string;
  owner: string;
  private: boolean;
};

type GithubApiCommit = {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    author: { name: string; date: string };
  };
  author?: { login?: string } | null;
};

type GithubApiRepo = {
  id: number;
  full_name: string;
  name: string;
  private: boolean;
  owner: { login: string };
};

type GithubApiPullRequest = {
  id: number;
  number: number;
  title: string;
  state: "open" | "closed";
  html_url: string;
  created_at: string;
  updated_at: string;
  merged_at?: string | null;
  user?: { login?: string | null } | null;
};

type GithubApiCommitDetails = GithubApiCommit & {
  stats?: { total: number; additions: number; deletions: number };
  files?: Array<{
    filename: string;
    status: string;
    additions: number;
    deletions: number;
    changes: number;
    patch?: string;
  }>;
};

function resolveRepo(fullName?: string): { owner: string; repo: string } {
  if (fullName) {
    const [owner, repo] = fullName.split("/");
    if (owner && repo) return { owner, repo };
  }
  if (!githubOwner || !githubRepo) {
    throw new Error("GITHUB_REPO_OWNER or GITHUB_REPO_NAME is missing.");
  }
  return { owner: githubOwner, repo: githubRepo };
}

export function getGithubRepoHint(fullName?: string): string {
  if (fullName) return fullName;
  if (!githubOwner || !githubRepo) return "GitHub repo is not configured.";
  return `${githubOwner}/${githubRepo}`;
}

export async function listCommits(
  token: string,
  featureName: string,
  fullName?: string
): Promise<GithubCommit[]> {
  const { owner, repo } = resolveRepo(fullName);

  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/commits?per_page=30`,
    {
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "user-agent": "mcp-app",
      },
    }
  );

  if (!res.ok) {
    throw new Error(`GitHub commits request failed: ${res.status}`);
  }

  const payload = (await res.json()) as GithubApiCommit[];
  const filtered = payload.filter((commit) =>
    commit.commit.message.toLowerCase().includes(featureName.toLowerCase())
  );

  const source = filtered.length > 0 ? filtered : payload.slice(0, 10);

  return source.slice(0, 10).map((commit) => ({
    sha: commit.sha.slice(0, 7),
    message: commit.commit.message.split("\n")[0],
    author: commit.author?.login ?? commit.commit.author.name,
    date: commit.commit.author.date,
    url: commit.html_url,
  }));
}

export async function listRepoCommits(
  token: string,
  fullName: string,
  options?: { limit?: number }
): Promise<GithubCommit[]> {
  const { owner, repo } = resolveRepo(fullName);
  const limit = Math.min(Math.max(options?.limit ?? 20, 1), 50);

  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/commits?per_page=${limit}`,
    {
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "user-agent": "mcp-app",
      },
    }
  );

  if (!res.ok) {
    throw new Error(`GitHub commits request failed: ${res.status}`);
  }

  const payload = (await res.json()) as GithubApiCommit[];
  return payload.slice(0, limit).map((commit) => ({
    sha: commit.sha.slice(0, 7),
    message: commit.commit.message.split("\n")[0],
    author: commit.author?.login ?? commit.commit.author.name,
    date: commit.commit.author.date,
    url: commit.html_url,
  }));
}

export async function listPullRequests(
  token: string,
  fullName: string,
  state: "open" | "closed" | "all"
): Promise<GithubPullRequest[]> {
  const { owner, repo } = resolveRepo(fullName);
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/pulls?state=${state}&per_page=30`,
    {
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "user-agent": "mcp-app",
      },
    }
  );

  if (!res.ok) {
    throw new Error(`GitHub pull requests request failed: ${res.status}`);
  }

  const payload = (await res.json()) as GithubApiPullRequest[];
  return payload.map((pr) => ({
    id: pr.id,
    number: pr.number,
    title: pr.title,
    state: pr.state,
    author: pr.user?.login ?? "unknown",
    url: pr.html_url,
    createdAt: pr.created_at,
    updatedAt: pr.updated_at,
    mergedAt: pr.merged_at ?? null,
  }));
}

export async function getCommitChanges(
  token: string,
  fullName: string,
  sha: string
): Promise<GithubCommitDetails> {
  const { owner, repo } = resolveRepo(fullName);
  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/commits/${sha}`, {
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "user-agent": "mcp-app",
    },
  });

  if (!res.ok) {
    throw new Error(`GitHub commit request failed: ${res.status}`);
  }

  const payload = (await res.json()) as GithubApiCommitDetails;
  return {
    sha: payload.sha.slice(0, 7),
    message: payload.commit.message.split("\n")[0],
    author: payload.author?.login ?? payload.commit.author.name,
    date: payload.commit.author.date,
    url: payload.html_url,
    stats: payload.stats,
    files:
      payload.files?.map((file) => ({
        filename: file.filename,
        status: file.status,
        additions: file.additions,
        deletions: file.deletions,
        changes: file.changes,
        patch: file.patch,
      })) ?? [],
  };
}

export async function listRepos(token: string): Promise<GithubRepo[]> {
  const res = await fetch("https://api.github.com/user/repos?per_page=100&sort=updated", {
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "user-agent": "mcp-app",
    },
  });

  if (!res.ok) {
    throw new Error(`GitHub repos request failed: ${res.status}`);
  }

  const payload = (await res.json()) as GithubApiRepo[];
  return payload.map((repo) => ({
    id: repo.id,
    fullName: repo.full_name,
    name: repo.name,
    owner: repo.owner.login,
    private: repo.private,
  }));
}
