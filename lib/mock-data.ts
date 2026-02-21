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
