import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  projectMappings: defineTable({
    taigaUserId: v.string(),
    taigaProjectId: v.number(),
    taigaProjectSlug: v.string(),
    taigaProjectName: v.string(),
    githubRepoFullName: v.optional(v.string()),
    githubRepoId: v.optional(v.number()),
    githubRepoName: v.optional(v.string()),
    updatedAt: v.string(),
  }).index("by_taiga_user_id", ["taigaUserId"]),
});
