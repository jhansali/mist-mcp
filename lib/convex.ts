import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";

const convexUrl = process.env.CONVEX_URL ?? process.env.CONVEX_DEPLOYMENT_URL ?? "";

export type ProjectMapping = {
  taigaUserId: string;
  taigaProjectId: number;
  taigaProjectSlug: string;
  taigaProjectName: string;
  githubRepoFullName?: string;
  githubRepoId?: number;
  githubRepoName?: string;
  updatedAt: string;
};

export function createConvexClient(): ConvexHttpClient {
  if (!convexUrl) {
    throw new Error("CONVEX_URL is not configured.");
  }
  return new ConvexHttpClient(convexUrl);
}

export const projectMappingGet = makeFunctionReference<
  "query",
  { taigaUserId: string },
  ProjectMapping | null
>("projectMappings:getByTaigaUserId");

export const projectMappingSetTaiga = makeFunctionReference<
  "mutation",
  {
    taigaUserId: string;
    taigaProjectId: number;
    taigaProjectSlug: string;
    taigaProjectName: string;
  },
  ProjectMapping
>("projectMappings:setTaigaProject");

export const projectMappingSetGithub = makeFunctionReference<
  "mutation",
  {
    taigaUserId: string;
    githubRepoFullName: string;
    githubRepoId?: number;
    githubRepoName?: string;
  },
  ProjectMapping
>("projectMappings:setGithubRepo");
