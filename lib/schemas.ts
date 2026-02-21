import { z } from "zod";

export const sprintSchema = z.object({
  id: z.string(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  daysRemaining: z.number(),
  totalPoints: z.number(),
  completedPoints: z.number(),
  velocityPerWeek: z.number(),
});

export const storySchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(["todo", "in_progress", "blocked", "done"]),
  points: z.number(),
  assignee: z.string().nullable(),
  updatedAt: z.string(),
});

export const commitSchema = z.object({
  sha: z.string(),
  message: z.string(),
  author: z.string(),
  date: z.string(),
  url: z.string(),
});

export const featureProgressPropsSchema = z.object({
  featureName: z.string(),
  percentComplete: z.number(),
  status: z.string(),
  etaDate: z.string().nullable(),
  summary: z.string(),
  sprint: sprintSchema,
  stories: z.array(storySchema),
  blockers: z.array(z.string()),
  commits: z.array(commitSchema),
  insights: z.array(z.string()),
  match: z
    .object({
      query: z.string(),
      confidence: z.number(),
      suggestions: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
        })
      ),
    })
    .optional(),
});

export type FeatureProgressProps = z.infer<typeof featureProgressPropsSchema>;
