import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const getByTaigaUserId = query({
  args: { taigaUserId: v.string() },
  handler: async (ctx, args) => {
    return ctx.db
      .query("projectMappings")
      .withIndex("by_taiga_user_id", (q) => q.eq("taigaUserId", args.taigaUserId))
      .unique();
  },
});

export const setTaigaProject = mutation({
  args: {
    taigaUserId: v.string(),
    taigaProjectId: v.number(),
    taigaProjectSlug: v.string(),
    taigaProjectName: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("projectMappings")
      .withIndex("by_taiga_user_id", (q) => q.eq("taigaUserId", args.taigaUserId))
      .unique();

    const updatedAt = new Date().toISOString();

    if (existing) {
      await ctx.db.patch(existing._id, {
        taigaProjectId: args.taigaProjectId,
        taigaProjectSlug: args.taigaProjectSlug,
        taigaProjectName: args.taigaProjectName,
        updatedAt,
      });
      return { ...existing, ...args, updatedAt };
    }

    const id = await ctx.db.insert("projectMappings", {
      taigaUserId: args.taigaUserId,
      taigaProjectId: args.taigaProjectId,
      taigaProjectSlug: args.taigaProjectSlug,
      taigaProjectName: args.taigaProjectName,
      updatedAt,
    });

    return { _id: id, ...args, updatedAt };
  },
});

export const setGithubRepo = mutation({
  args: {
    taigaUserId: v.string(),
    githubRepoFullName: v.string(),
    githubRepoId: v.optional(v.number()),
    githubRepoName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("projectMappings")
      .withIndex("by_taiga_user_id", (q) => q.eq("taigaUserId", args.taigaUserId))
      .unique();

    const updatedAt = new Date().toISOString();

    if (existing) {
      await ctx.db.patch(existing._id, {
        githubRepoFullName: args.githubRepoFullName,
        githubRepoId: args.githubRepoId,
        githubRepoName: args.githubRepoName,
        updatedAt,
      });
      return { ...existing, ...args, updatedAt };
    }

    const id = await ctx.db.insert("projectMappings", {
      taigaUserId: args.taigaUserId,
      taigaProjectId: 0,
      taigaProjectSlug: "",
      taigaProjectName: "",
      githubRepoFullName: args.githubRepoFullName,
      githubRepoId: args.githubRepoId,
      githubRepoName: args.githubRepoName,
      updatedAt,
    });

    return { _id: id, ...args, updatedAt };
  },
});
