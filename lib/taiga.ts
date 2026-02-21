type TaigaProject = {
  id: number;
  name: string;
  slug: string;
};

type TaigaMilestone = {
  id: number;
  name: string;
  estimated_start: string | null;
  estimated_finish: string | null;
  closed: boolean;
};

type TaigaMilestoneStats = {
  days?: Array<{ day: string; open_points: number }>;
  total_points?: Record<string, number>;
};

type TaigaUserStory = {
  id: number;
  subject: string;
  is_closed: boolean;
  is_blocked: boolean;
  total_points?: number;
  assigned_to_extra_info?: { full_name_display?: string };
  modified_date?: string;
};

const baseUrl = process.env.TAIGA_BASE_URL ?? "https://api.taiga.io";
const projectSlug = process.env.TAIGA_PROJECT_SLUG ?? "";

const projectCache = new Map<string, TaigaProject>();

function buildUrl(path: string, params?: Record<string, string | number | boolean | undefined>) {
  const url = new URL(`${baseUrl}${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null) continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

async function taigaFetch<T>(path: string, token: string, params?: Record<string, any>): Promise<T> {
  const url = buildUrl(path, params);
  const res = await fetch(url, {
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Taiga request failed: ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export function getTaigaProjectSlug(): string {
  return projectSlug;
}

export async function getProjectBySlug(token: string): Promise<TaigaProject> {
  if (!projectSlug) {
    throw new Error("TAIGA_PROJECT_SLUG is not configured.");
  }

  const cached = projectCache.get(projectSlug);
  if (cached) return cached;

  const project = await taigaFetch<TaigaProject>("/api/v1/projects/by_slug", token, {
    slug: projectSlug,
  });

  projectCache.set(projectSlug, project);
  return project;
}

export async function listMilestones(token: string, projectId: number, closed?: boolean) {
  return taigaFetch<TaigaMilestone[]>("/api/v1/milestones", token, {
    project: projectId,
    closed,
  });
}

export async function getMilestoneStats(token: string, milestoneId: number) {
  return taigaFetch<TaigaMilestoneStats>(`/api/v1/milestones/${milestoneId}/stats`, token);
}

export async function listUserStories(token: string, projectId: number) {
  return taigaFetch<TaigaUserStory[]>("/api/v1/userstories", token, {
    project: projectId,
  });
}

export function selectCurrentMilestone(openMilestones: TaigaMilestone[], closedMilestones: TaigaMilestone[]) {
  if (openMilestones.length > 0) {
    return openMilestones[0];
  }

  const sorted = [...closedMilestones].sort((a, b) =>
    (b.estimated_finish ?? "").localeCompare(a.estimated_finish ?? "")
  );

  return sorted[0];
}

export function summarizeSprint(milestone: TaigaMilestone | undefined, stats: TaigaMilestoneStats | undefined) {
  if (!milestone) {
    return {
      id: "unknown",
      name: "No active sprint",
      startDate: "",
      endDate: "",
      daysRemaining: 0,
      totalPoints: 0,
      completedPoints: 0,
      velocityPerWeek: 0,
    };
  }

  const totalPoints = stats?.total_points
    ? Object.values(stats.total_points).reduce((sum, value) => sum + value, 0)
    : 0;
  const lastOpen = stats?.days?.length ? stats.days[stats.days.length - 1].open_points : 0;
  const completedPoints = totalPoints ? Math.max(0, totalPoints - lastOpen) : 0;
  const totalDays = stats?.days?.length ?? 0;
  const velocityPerWeek = totalDays ? (totalPoints / totalDays) * 7 : 0;
  const endDate = milestone.estimated_finish ?? "";
  const daysRemaining = endDate
    ? Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
    : 0;

  return {
    id: String(milestone.id),
    name: milestone.name,
    startDate: milestone.estimated_start ?? "",
    endDate,
    daysRemaining,
    totalPoints,
    completedPoints,
    velocityPerWeek: Math.round(velocityPerWeek * 10) / 10,
  };
}

export function mapUserStories(stories: TaigaUserStory[]) {
  return stories.map((story) => {
    const status = story.is_closed
      ? "done"
      : story.is_blocked
        ? "blocked"
        : "in_progress";

    return {
      id: String(story.id),
      title: story.subject,
      status,
      points: story.total_points ?? 0,
      assignee: story.assigned_to_extra_info?.full_name_display ?? null,
      updatedAt: story.modified_date ?? new Date().toISOString(),
    } as const;
  });
}
