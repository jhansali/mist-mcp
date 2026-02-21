import type { FeatureProgressProps } from "./schemas";

export type FeatureSnapshot = {
  featureName: string;
  match?: {
    query: string;
    confidence: number;
    suggestions: Array<{ id: string; title: string }>;
  };
  sprint: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    daysRemaining: number;
    totalPoints: number;
    completedPoints: number;
    velocityPerWeek: number;
  };
  stories: Array<{
    id: string;
    title: string;
    status: "todo" | "in_progress" | "blocked" | "done";
    points: number;
    assignee: string | null;
    updatedAt: string;
  }>;
  commits: Array<{
    sha: string;
    message: string;
    author: string;
    date: string;
    url: string;
  }>;
};

const dayMs = 24 * 60 * 60 * 1000;

function clampPercent(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function computeEtaDate(remainingPoints: number, velocityPerWeek: number): string | null {
  if (velocityPerWeek <= 0) return null;
  const weeks = remainingPoints / velocityPerWeek;
  const eta = new Date(Date.now() + weeks * 7 * dayMs);
  return eta.toISOString().slice(0, 10);
}

export function analyzeFeatureProgress(snapshot: FeatureSnapshot): FeatureProgressProps {
  if (snapshot.match && snapshot.match.confidence < 0.5) {
    const suggestionText = snapshot.match.suggestions.length
      ? `Top matches: ${snapshot.match.suggestions.map((item) => item.title).join(", ")}.`
      : "No close matches found.";

    return {
      featureName: snapshot.featureName,
      percentComplete: 0,
      status: "Needs clarification",
      etaDate: null,
      summary: `Couldn't confidently match the feature "${snapshot.match.query}". ${suggestionText}`,
      sprint: snapshot.sprint,
      stories: snapshot.stories,
      blockers: snapshot.stories
        .filter((story) => story.status === "blocked")
        .map((story) => `${story.id}: ${story.title}`),
      commits: snapshot.commits,
      insights: ["Provide a more specific feature name or pick one of the suggestions."],
      match: snapshot.match,
    };
  }

  const remainingPoints = snapshot.sprint.totalPoints - snapshot.sprint.completedPoints;
  const percentComplete = clampPercent(
    (snapshot.sprint.completedPoints / snapshot.sprint.totalPoints) * 100
  );
  const etaDate = computeEtaDate(remainingPoints, snapshot.sprint.velocityPerWeek);
  const blockers = snapshot.stories
    .filter((story) => story.status === "blocked")
    .map((story) => `${story.id}: ${story.title}`);

  const inProgress = snapshot.stories.filter((story) => story.status === "in_progress").length;
  const done = snapshot.stories.filter((story) => story.status === "done").length;

  const status = blockers.length > 0
    ? "At risk"
    : percentComplete >= 90
      ? "Near completion"
      : "On track";

  const summary = `The ${snapshot.featureName} feature is ${percentComplete}% done. ` +
    `${done} stories are done and ${inProgress} are in progress. ` +
    (blockers.length > 0
      ? `Current blockers: ${blockers.join(", ")}. `
      : "No active blockers reported. ") +
    (etaDate ? `ETA is ${etaDate} based on current velocity.` : "ETA is not available yet.");

  const insights = [
    `Sprint ${snapshot.sprint.name} has ${remainingPoints} points remaining with ${snapshot.sprint.daysRemaining} days left.`,
    `Velocity is tracking at ${snapshot.sprint.velocityPerWeek} points/week.`,
  ];

  return {
    featureName: snapshot.featureName,
    percentComplete,
    status,
    etaDate,
    summary,
    sprint: snapshot.sprint,
    stories: snapshot.stories,
    blockers,
    commits: snapshot.commits,
    insights,
    match: snapshot.match,
  };
}
