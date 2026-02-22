import type { FeatureSnapshot } from "./analysis";
import { listCommits } from "./github";
import { getMockFeatureSnapshot } from "./mock-data";
import { matchStories } from "./feature-match";
import {
  getMilestoneStats,
  getProjectById,
  getProjectBySlug,
  listMilestones,
  listUserStories,
  mapUserStories,
  selectCurrentMilestone,
  summarizeSprint,
} from "./taiga";

export type FeatureSnapshotOptions = {
  featureName: string;
  useMocks: boolean;
  taigaToken?: string;
  taigaProjectId?: number;
  taigaProjectSlug?: string;
  githubToken?: string;
  githubRepoFullName?: string;
};

export async function loadFeatureSnapshot(
  options: FeatureSnapshotOptions
): Promise<FeatureSnapshot> {
  if (options.useMocks) {
    return getMockFeatureSnapshot(options.featureName);
  }

  if (!options.taigaToken) {
    throw new Error("Taiga auth token is missing.");
  }

  const project = options.taigaProjectId
    ? await getProjectById(options.taigaToken, options.taigaProjectId)
    : await getProjectBySlug(options.taigaToken, options.taigaProjectSlug);
  const [openMilestones, closedMilestones, stories] = await Promise.all([
    listMilestones(options.taigaToken, project.id, false),
    listMilestones(options.taigaToken, project.id, true),
    listUserStories(options.taigaToken, project.id),
  ]);

  const currentMilestone = selectCurrentMilestone(openMilestones, closedMilestones);
  const milestoneStats = currentMilestone
    ? await getMilestoneStats(options.taigaToken, currentMilestone.id)
    : undefined;
  const sprint = summarizeSprint(currentMilestone, milestoneStats);
  const mappedStories = mapUserStories(stories);
  const matchResult = matchStories(options.featureName, mappedStories);

  const commits = options.githubToken
    ? await listCommits(options.githubToken, options.featureName, options.githubRepoFullName)
    : [];

  return {
    featureName: options.featureName,
    sprint,
    stories: matchResult.matched.length > 0 ? matchResult.matched : mappedStories,
    commits,
    match: {
      query: matchResult.match.query,
      confidence: matchResult.match.confidence,
      suggestions: matchResult.match.suggestions.map((item) => ({
        id: item.id,
        title: item.title,
      })),
    },
  };
}
