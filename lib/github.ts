const githubOwner = process.env.GITHUB_REPO_OWNER ?? "";
const githubRepo = process.env.GITHUB_REPO_NAME ?? "";

export type GithubCommit = {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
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

export function getGithubRepoHint(): string {
  if (!githubOwner || !githubRepo) {
    return "GitHub repo is not configured.";
  }
  return `${githubOwner}/${githubRepo}`;
}

export async function listCommits(token: string, featureName: string): Promise<GithubCommit[]> {
  if (!githubOwner || !githubRepo) {
    throw new Error("GITHUB_REPO_OWNER or GITHUB_REPO_NAME is missing.");
  }

  const res = await fetch(
    `https://api.github.com/repos/${githubOwner}/${githubRepo}/commits?per_page=30`,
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
