import type { FeatureSnapshot } from "./analysis";

const nowIso = () => new Date().toISOString();

export function getMockFeatureSnapshot(featureName: string): FeatureSnapshot {
  return {
    featureName,
    sprint: {
      id: "sprint-24",
      name: "Sprint 24",
      startDate: "2025-02-10",
      endDate: "2025-02-28",
      daysRemaining: 7,
      totalPoints: 50,
      completedPoints: 34,
      velocityPerWeek: 10,
    },
    stories: [
      {
        id: "US-441",
        title: "Feature flag setup for rollout",
        status: "done",
        points: 5,
        assignee: "Ari",
        updatedAt: nowIso(),
      },
      {
        id: "US-447",
        title: "Backend API endpoints for X",
        status: "in_progress",
        points: 13,
        assignee: "Maya",
        updatedAt: nowIso(),
      },
      {
        id: "US-452",
        title: "Frontend UI for X",
        status: "in_progress",
        points: 8,
        assignee: "Zane",
        updatedAt: nowIso(),
      },
      {
        id: "US-455",
        title: "Integration tests + load testing",
        status: "blocked",
        points: 5,
        assignee: "Rina",
        updatedAt: nowIso(),
      },
      {
        id: "US-459",
        title: "Docs and release checklist",
        status: "todo",
        points: 3,
        assignee: null,
        updatedAt: nowIso(),
      },
    ],
    commits: [
      {
        sha: "a9f4b1c",
        message: "Implement core API handlers for X feature",
        author: "Maya",
        date: nowIso(),
        url: "https://github.com/example/repo/commit/a9f4b1c",
      },
      {
        sha: "c3d9e21",
        message: "Add UI layout and empty state for X",
        author: "Zane",
        date: nowIso(),
        url: "https://github.com/example/repo/commit/c3d9e21",
      },
      {
        sha: "f2b0aa7",
        message: "Fix validation edge case for X payloads",
        author: "Maya",
        date: nowIso(),
        url: "https://github.com/example/repo/commit/f2b0aa7",
      },
    ],
  };
}

export type MockTaigaProject = {
  id: number;
  name: string;
  slug: string;
};

export type MockTaigaUser = {
  id: number;
  username: string;
  fullName: string;
};

export type MockGithubRepo = {
  id: number;
  fullName: string;
  name: string;
  owner: string;
  private: boolean;
};

export type MockGithubPullRequest = {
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

export type MockGithubCommit = {
  sha: string;
  message: string;
  author: string;
  date: string;
  url: string;
};

export type MockGithubCommitDetails = MockGithubCommit & {
  stats: { total: number; additions: number; deletions: number };
  files: Array<{
    filename: string;
    status: string;
    additions: number;
    deletions: number;
    changes: number;
    patch?: string;
  }>;
};

const mockTaigaProjects: MockTaigaProject[] = [
  { id: 101, name: "Atlas Web", slug: "atlas-web" },
  { id: 102, name: "Beacon Mobile", slug: "beacon-mobile" },
  { id: 103, name: "Core Platform", slug: "core-platform" },
];

const mockTaigaUser: MockTaigaUser = {
  id: 42,
  username: "mock-user",
  fullName: "Mock User",
};

const mockGithubRepos: MockGithubRepo[] = [
  { id: 201, fullName: "acme/atlas-web", name: "atlas-web", owner: "acme", private: false },
  { id: 202, fullName: "acme/beacon-mobile", name: "beacon-mobile", owner: "acme", private: true },
  { id: 203, fullName: "acme/core-platform", name: "core-platform", owner: "acme", private: false },
];

const mockGithubPullRequests: MockGithubPullRequest[] = [
  {
    id: 901,
    number: 124,
    title: "Add onboarding flow for new users",
    state: "open",
    author: "maya",
    url: "https://github.com/acme/atlas-web/pull/124",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: 902,
    number: 118,
    title: "Fix analytics event payloads",
    state: "closed",
    author: "zane",
    url: "https://github.com/acme/atlas-web/pull/118",
    createdAt: nowIso(),
    updatedAt: nowIso(),
    mergedAt: nowIso(),
  },
];

const mockGithubCommits: MockGithubCommit[] = [
  {
    sha: "d9f3a21",
    message: "Refactor project selector layout",
    author: "Ari",
    date: nowIso(),
    url: "https://github.com/acme/atlas-web/commit/d9f3a21",
  },
  {
    sha: "b7c1e55",
    message: "Add retry to Taiga sync",
    author: "Maya",
    date: nowIso(),
    url: "https://github.com/acme/atlas-web/commit/b7c1e55",
  },
];

const mockGithubCommitDetails: MockGithubCommitDetails = {
  sha: "d9f3a21",
  message: "Refactor project selector layout",
  author: "Ari",
  date: nowIso(),
  url: "https://github.com/acme/atlas-web/commit/d9f3a21",
  stats: {
    total: 32,
    additions: 20,
    deletions: 12,
  },
  files: [
    {
      filename: "src/widgets/ProjectSetup.tsx",
      status: "modified",
      additions: 12,
      deletions: 8,
      changes: 20,
      patch: "@@ -10,6 +10,10 @@\n+const note = \"Updated layout\";",
    },
    {
      filename: "src/styles/widget.css",
      status: "modified",
      additions: 8,
      deletions: 4,
      changes: 12,
      patch: "@@ -1,4 +1,6 @@\n+.widget { padding: 16px; }",
    },
  ],
};

export function getMockTaigaProjects(): MockTaigaProject[] {
  return mockTaigaProjects;
}

export function getMockTaigaUser(): MockTaigaUser {
  return mockTaigaUser;
}

export function getMockGithubRepos(): MockGithubRepo[] {
  return mockGithubRepos;
}

export function getMockGithubPullRequests(): MockGithubPullRequest[] {
  return mockGithubPullRequests;
}

export function getMockGithubCommits(): MockGithubCommit[] {
  return mockGithubCommits;
}

export function getMockGithubCommitDetails(): MockGithubCommitDetails {
  return mockGithubCommitDetails;
}
