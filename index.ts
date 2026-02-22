import { MCPServer, error, object, text, widget } from "mcp-use/server";
import { z } from "zod";
import { loadFeatureSnapshot } from "./lib/data";
import {
  buildGithubAuthorizeUrl,
  consumeOAuthState,
  createOAuthState,
  exchangeGithubCode,
  getStoredToken,
  githubOauthProvider,
  loginTaigaNormal,
  setStoredToken,
} from "./lib/auth";
import {
  getCommitChanges,
  getGithubRepoHint,
  listCommits,
  listPullRequests,
  listRepoCommits,
  listRepos,
} from "./lib/github";
import {
  createConvexClient,
  projectMappingGet,
  projectMappingSetGithub,
  projectMappingSetTaiga,
} from "./lib/convex";
import {
  getMockGithubCommitDetails,
  getMockGithubCommits,
  getMockGithubPullRequests,
  getMockGithubRepos,
  getMockTaigaProjects,
  getMockTaigaUser,
} from "./lib/mock-data";
import { getCurrentUser, getProjectById, getProjectBySlug, listProjects } from "./lib/taiga";

const USE_MOCKS = process.env.USE_MOCK_DATA !== "false";
const AUTH_ENABLED = process.env.MCP_AUTH_ENABLED !== "false";
const githubOAuth = AUTH_ENABLED ? githubOauthProvider() : undefined;

const server = new MCPServer({
  name: "mcp-app",
  title: "Project Pulse",
  version: "1.0.0",
  description: "Qualitative team performance insights from Taiga + GitHub",
  baseUrl: process.env.MCP_URL || "http://localhost:3000",
  favicon: "favicon.ico",
  websiteUrl: "https://mcp-use.com",
  icons: [
    {
      src: "icon.svg",
      mimeType: "image/svg+xml",
      sizes: ["512x512"],
    },
  ],
  oauth: githubOAuth,
});

function resolveUserId(ctx: { auth?: { user?: { userId?: string } } }): string | null {
  if (ctx.auth?.user?.userId) return ctx.auth.user.userId;
  return AUTH_ENABLED ? null : "local-dev";
}

function resolveGithubToken(ctx: { auth?: { accessToken?: string } }): string | null {
  if (ctx.auth?.accessToken) return ctx.auth.accessToken;
  if (!AUTH_ENABLED) {
    if (process.env.GITHUB_DEV_TOKEN) return process.env.GITHUB_DEV_TOKEN;
    const stored = getStoredToken("github", "local-dev");
    if (stored) return stored.accessToken;
  }
  return null;
}

async function resolveTaigaUserId(taigaToken?: string): Promise<string | null> {
  if (USE_MOCKS) return String(getMockTaigaUser().id);
  if (!taigaToken) return null;
  const user = await getCurrentUser(taigaToken);
  return String(user.id);
}

async function resolveTaigaMemberId(taigaToken?: string): Promise<number | null> {
  if (USE_MOCKS) return getMockTaigaUser().id;
  if (!taigaToken) return null;
  const user = await getCurrentUser(taigaToken);
  return user.id;
}

async function resolveGithubRepoFullName(options: {
  ctx: { auth?: { user?: { userId?: string } } };
  fullName?: string;
}): Promise<string | null> {
  if (options.fullName) return options.fullName;
  const userId = resolveUserId(options.ctx);
  const taigaToken = userId ? getStoredToken("taiga", userId)?.accessToken : undefined;
  if (!taigaToken && !USE_MOCKS) return null;
  try {
    const mapping = await getProjectMapping(taigaToken);
    return mapping?.githubRepoFullName ?? null;
  } catch {
    return null;
  }
}

async function getProjectMapping(taigaToken?: string) {
  const taigaUserId = await resolveTaigaUserId(taigaToken);
  if (!taigaUserId) return null;
  const client = createConvexClient();
  return client.query(projectMappingGet, { taigaUserId });
}

async function setTaigaProjectMapping(options: {
  taigaToken?: string;
  projectId?: number;
  projectSlug?: string;
}) {
  const taigaUserId = await resolveTaigaUserId(options.taigaToken);
  if (!taigaUserId) {
    throw new Error("Taiga user is not available.");
  }

  const project = USE_MOCKS
    ? getMockTaigaProjects().find((item) =>
        options.projectId ? item.id === options.projectId : item.slug === options.projectSlug
      )
    : options.projectId
      ? await getProjectById(options.taigaToken as string, options.projectId)
      : await getProjectBySlug(options.taigaToken as string, options.projectSlug);

  if (!project) {
    throw new Error("Taiga project not found.");
  }

  const client = createConvexClient();
  return client.mutation(projectMappingSetTaiga, {
    taigaUserId,
    taigaProjectId: project.id,
    taigaProjectSlug: project.slug,
    taigaProjectName: project.name,
  });
}

async function setGithubRepoMapping(options: {
  taigaToken?: string;
  fullName: string;
  repoId?: number;
  repoName?: string;
}) {
  const taigaUserId = await resolveTaigaUserId(options.taigaToken);
  if (!taigaUserId) {
    throw new Error("Taiga user is not available.");
  }

  const client = createConvexClient();
  return client.mutation(projectMappingSetGithub, {
    taigaUserId,
    githubRepoFullName: options.fullName,
    githubRepoId: options.repoId,
    githubRepoName: options.repoName,
  });
}

server.app.get("/authorize", async (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");

  if (!code || !state) {
    return c.text("Missing code or state.", 400);
  }

  const userId = consumeOAuthState(state);
  if (!userId) {
    return c.text("Invalid or expired OAuth state.", 400);
  }

  try {
    const token = await exchangeGithubCode(code);
    setStoredToken("github", userId, token);
    return c.text("GitHub connected. You can return to ChatGPT.");
  } catch (err) {
    return c.text(
      `GitHub connection failed: ${err instanceof Error ? err.message : "Unknown error"}`,
      500
    );
  }
});

server.app.get("/taiga-login", (c) => {
  const state = c.req.query("state") ?? "";
  return c.html(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Connect Taiga</title>
    <style>
      body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; background: #f6f6f6; color: #1a1a1a; }
      .card { max-width: 420px; margin: 8vh auto; background: #fff; border: 1px solid #e0e0e0; border-radius: 14px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.06); }
      h1 { font-size: 20px; margin: 0 0 12px; }
      label { display: block; font-size: 12px; color: #555; margin: 12px 0 6px; }
      input { width: 100%; padding: 10px 12px; border: 1px solid #d0d0d0; border-radius: 8px; font-size: 14px; }
      button { margin-top: 16px; width: 100%; padding: 10px 12px; border: 0; border-radius: 8px; background: #1a1a1a; color: #fff; font-size: 14px; cursor: pointer; }
      .note { font-size: 12px; color: #666; margin-top: 10px; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Connect Taiga</h1>
      <form method="post" action="/taiga-login">
        <input type="hidden" name="state" value="${state}" />
        <label for="username">Taiga username or email</label>
        <input id="username" name="username" required />
        <label for="password">Password</label>
        <input id="password" name="password" type="password" required />
        <button type="submit">Connect</button>
      </form>
      <div class="note">Credentials are used once to fetch a token and are not stored.</div>
    </div>
  </body>
</html>`);
});

server.app.post("/taiga-login", async (c) => {
  const body = await c.req.parseBody();
  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";
  const state = typeof body.state === "string" ? body.state : "";
  const userId = state ? consumeOAuthState(state) : null;

  if (!userId) {
    return c.text("Missing or expired login state. Request a new Taiga auth URL.", 401);
  }

  if (!username || !password) {
    return c.text("Missing username or password.", 400);
  }

  try {
    const token = await loginTaigaNormal({ username, password });
    setStoredToken("taiga", userId, token);
    return c.text("Taiga connected. You can return to ChatGPT.");
  } catch (err) {
    return c.text(
      `Taiga connection failed: ${err instanceof Error ? err.message : "Unknown error"}`,
      500
    );
  }
});

server.tool(
  {
    name: "get-connection-status",
    description: "Check whether GitHub and Taiga OAuth connections are configured",
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (_args, ctx) => {
    const userId = resolveUserId(ctx);
    if (!userId) {
      return error("Authentication required. Configure GitHub OAuth to continue.");
    }

    const taigaToken = getStoredToken("taiga", userId);
    let mapping = null;
    if (taigaToken || USE_MOCKS) {
      try {
        mapping = await getProjectMapping(taigaToken?.accessToken);
      } catch (err) {
        return error(
          `Failed to load project mapping: ${err instanceof Error ? err.message : "Unknown error"}`
        );
      }
    }

    return object({
      github: {
        connected: Boolean(resolveGithubToken(ctx)),
        repo: getGithubRepoHint(mapping?.githubRepoFullName),
      },
      taiga: {
        connected: Boolean(taigaToken),
        project: mapping
          ? {
              id: mapping.taigaProjectId,
              name: mapping.taigaProjectName,
              slug: mapping.taigaProjectSlug,
            }
          : null,
      },
    });
  }
);

server.tool(
  {
    name: "get-github-auth-url",
    description: "Get the GitHub OAuth URL to connect GitHub for the authenticated user",
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (_args, ctx) => {
    const userId = resolveUserId(ctx);
    if (!userId) {
      return error("Authentication required. Configure GitHub OAuth to continue.");
    }

    const state = createOAuthState(userId);
    const url = buildGithubAuthorizeUrl(state);

    if (!url) {
      return error("GitHub OAuth is not configured. Check environment variables.");
    }

    return object({
      url,
      instructions:
        "Open this URL to authorize GitHub. The server will store the token after redirect.",
    });
  }
);

server.tool(
  {
    name: "configure-project",
    description: "Open the project setup widget to view the current mapping",
    widget: {
      name: "project-setup",
      invoking: "Loading project setup...",
      invoked: "Project setup ready",
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (_args, ctx) => {
    const userId = resolveUserId(ctx);
    if (!userId) {
      return error("Authentication required. Configure GitHub OAuth to continue.");
    }

    const taigaToken = getStoredToken("taiga", userId)?.accessToken;
    const githubToken = resolveGithubToken(ctx);

    let mapping = null;
    if (taigaToken || USE_MOCKS) {
      try {
        mapping = await getProjectMapping(taigaToken);
      } catch (err) {
        return error(
          `Failed to load project mapping: ${err instanceof Error ? err.message : "Unknown error"}`
        );
      }
    }

    return widget({
      props: {
        current: mapping
          ? {
              taigaProjectId: mapping.taigaProjectId,
              taigaProjectSlug: mapping.taigaProjectSlug,
              taigaProjectName: mapping.taigaProjectName,
              githubRepoFullName: mapping.githubRepoFullName,
              githubRepoName: mapping.githubRepoName,
            }
          : null,
        taigaConnected: USE_MOCKS ? true : Boolean(taigaToken),
        githubConnected: Boolean(githubToken),
      },
      output: text("Project setup ready."),
    });
  }
);

server.tool(
  {
    name: "get-taiga-projects",
    description: "List Taiga projects available to the authenticated user",
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (_args, ctx) => {
    const userId = resolveUserId(ctx);
    if (!userId) {
      return error("Authentication required. Configure GitHub OAuth to continue.");
    }

    const taigaToken = getStoredToken("taiga", userId)?.accessToken;
    if (!USE_MOCKS && !taigaToken) {
      return error("Taiga is not connected. Run get-taiga-auth-url.");
    }

    const projects = USE_MOCKS
      ? getMockTaigaProjects()
      : await listProjects(taigaToken as string, {
          memberId: (await resolveTaigaMemberId(taigaToken as string)) ?? undefined,
        });

    return object({ projects });
  }
);

server.tool(
  {
    name: "set-taiga-project",
    description: "Store the Taiga project selection for the authenticated user",
    schema: z.object({
      projectId: z.number().optional(),
      projectSlug: z.string().optional(),
    }),
    annotations: {
      readOnlyHint: false,
      openWorldHint: true,
    },
  },
  async ({ projectId, projectSlug }, ctx) => {
    const userId = resolveUserId(ctx);
    if (!userId) {
      return error("Authentication required. Configure GitHub OAuth to continue.");
    }

    if (!projectId && !projectSlug) {
      return error("Provide a Taiga projectId or projectSlug.");
    }

    const taigaToken = getStoredToken("taiga", userId)?.accessToken;
    if (!USE_MOCKS && !taigaToken) {
      return error("Taiga is not connected. Run get-taiga-auth-url.");
    }

    try {
      const mapping = await setTaigaProjectMapping({
        taigaToken,
        projectId,
        projectSlug,
      });
      return object({
        status: "saved",
        project: {
          id: mapping.taigaProjectId,
          name: mapping.taigaProjectName,
          slug: mapping.taigaProjectSlug,
        },
      });
    } catch (err) {
      return error(
        `Failed to store Taiga project: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    }
  }
);

server.tool(
  {
    name: "get-github-repos",
    description: "List GitHub repos available to the authenticated user",
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (_args, ctx) => {
    const githubToken = resolveGithubToken(ctx);
    if (!githubToken) {
      return error("GitHub authentication is required.");
    }

    const repos = USE_MOCKS ? getMockGithubRepos() : await listRepos(githubToken);
    return object({ repos });
  }
);

server.tool(
  {
    name: "set-github-repo",
    description: "Store the GitHub repo selection for the authenticated user",
    schema: z.object({
      fullName: z.string().describe("owner/repo full name"),
      repoId: z.number().optional(),
      repoName: z.string().optional(),
      assumed: z.boolean().optional(),
      confirmed: z.boolean().optional(),
    }),
    annotations: {
      readOnlyHint: false,
      openWorldHint: true,
    },
  },
  async ({ fullName, repoId, repoName, assumed, confirmed }, ctx) => {
    const userId = resolveUserId(ctx);
    if (!userId) {
      return error("Authentication required. Configure GitHub OAuth to continue.");
    }

    if (assumed && !confirmed) {
      return error("Repo selection was assumed. Confirm with the user and retry.");
    }

    const taigaToken = getStoredToken("taiga", userId)?.accessToken;
    if (!USE_MOCKS && !taigaToken) {
      return error("Taiga is not connected. Connect Taiga before saving the repo.");
    }

    let existing = null;
    if (taigaToken || USE_MOCKS) {
      try {
        existing = await getProjectMapping(taigaToken);
      } catch (err) {
        return error(
          `Failed to load project mapping: ${err instanceof Error ? err.message : "Unknown error"}`
        );
      }
    }

    if (!existing?.taigaProjectId && !existing?.taigaProjectSlug) {
      return error("Select a Taiga project first (configure-project or set-taiga-project).");
    }

    let resolvedRepoId = repoId;
    let resolvedRepoName = repoName;
    const githubToken = resolveGithubToken(ctx);
    if ((!resolvedRepoId || !resolvedRepoName) && githubToken) {
      const repos = USE_MOCKS ? getMockGithubRepos() : await listRepos(githubToken);
      const match = repos.find((repo) => repo.fullName === fullName);
      resolvedRepoId = resolvedRepoId ?? match?.id;
      resolvedRepoName = resolvedRepoName ?? match?.name;
    }

    try {
      const mapping = await setGithubRepoMapping({
        taigaToken,
        fullName,
        repoId: resolvedRepoId,
        repoName: resolvedRepoName,
      });
      return object({
        status: "saved",
        repo: {
          fullName: mapping.githubRepoFullName,
          name: mapping.githubRepoName ?? resolvedRepoName ?? fullName.split("/")[1],
        },
      });
    } catch (err) {
      return error(
        `Failed to store GitHub repo: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    }
  }
);

server.tool(
  {
    name: "get-taiga-auth-url",
    description: "Get the Taiga login URL to connect an account",
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (_args, ctx) => {
    const userId = resolveUserId(ctx);
    if (!userId) {
      return error("Authentication required. Configure GitHub OAuth to continue.");
    }

    const baseUrl = process.env.MCP_URL || "http://localhost:3000";
    const state = createOAuthState(userId);
    return object({
      url: `${baseUrl}/taiga-login?state=${state}`,
      instructions: "Open this URL to sign in to Taiga. The server will store the token.",
    });
  }
);

const fruitFacts: Record<string, string[]> = {
  strawberry: ["Rich in vitamin C.", "A member of the rose family."],
  apple: ["High in fiber.", "Grows on trees worldwide."],
  banana: ["Botanically a berry.", "Great source of potassium."],
};

server.tool(
  {
    name: "get-fruit-details",
    description: "Return fun facts about a fruit (demo tool)",
    schema: z.object({
      fruit: z.string(),
    }),
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async ({ fruit }) => {
    const key = fruit.toLowerCase();
    return object({
      fruit,
      facts: fruitFacts[key] ?? ["Fresh and tasty."],
    });
  }
);

server.tool(
  {
    name: "get-current-sprint",
    description: "Fetch the current sprint details and stories for a feature",
    schema: z.object({
      feature: z.string().describe("Feature name to scope the sprint view"),
    }),
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async ({ feature }, ctx) => {
    const userId = resolveUserId(ctx);
    const taigaToken = userId ? getStoredToken("taiga", userId)?.accessToken : undefined;
    if (!USE_MOCKS && !taigaToken) {
      return error("Taiga is not connected. Run get-taiga-auth-url.");
    }

    let mapping = null;
    try {
      mapping = taigaToken || USE_MOCKS ? await getProjectMapping(taigaToken) : null;
    } catch (err) {
      return error(
        `Failed to load project mapping: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    }

    if (!mapping?.taigaProjectId && !mapping?.taigaProjectSlug) {
      return error("No Taiga project selected. Run configure-project or set-taiga-project.");
    }

    const snapshot = await loadFeatureSnapshot({
      featureName: feature,
      useMocks: USE_MOCKS,
      taigaToken,
      taigaProjectId: mapping.taigaProjectId || undefined,
      taigaProjectSlug: mapping.taigaProjectSlug || undefined,
    });

    const blockers = snapshot.stories
      .filter((story) => story.status === "blocked")
      .map((story) => `${story.id}: ${story.title}`);

    return object({
      sprint: snapshot.sprint,
      stories: snapshot.stories,
      blockers,
    });
  }
);

server.tool(
  {
    name: "get-github-activity",
    description: "Fetch recent GitHub commits for a feature",
    schema: z.object({
      feature: z.string().describe("Feature name to scope GitHub activity"),
    }),
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async ({ feature }, ctx) => {
    const githubToken = resolveGithubToken(ctx);
    if (!githubToken) {
      return error("GitHub authentication is required.");
    }

    const userId = resolveUserId(ctx);
    const taigaToken = userId ? getStoredToken("taiga", userId)?.accessToken : undefined;
    let mapping = null;
    if (taigaToken || USE_MOCKS) {
      try {
        mapping = await getProjectMapping(taigaToken);
      } catch (err) {
        return error(
          `Failed to load project mapping: ${err instanceof Error ? err.message : "Unknown error"}`
        );
      }
    }

    if (!mapping?.githubRepoFullName) {
      return error("No GitHub repo selected. Run configure-project or set-github-repo.");
    }

    const commits = USE_MOCKS
      ? (await loadFeatureSnapshot({
          featureName: feature,
          useMocks: true,
        })).commits
      : await listCommits(githubToken, feature, mapping.githubRepoFullName);

    return object({
      commits,
    });
  }
);

server.tool(
  {
    name: "get-github-pull-requests",
    description: "Fetch GitHub pull requests for the selected repo",
    schema: z.object({
      state: z.enum(["open", "closed", "all"]).optional(),
      fullName: z.string().optional().describe("owner/repo full name"),
    }),
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async ({ state, fullName }, ctx) => {
    const githubToken = resolveGithubToken(ctx);
    if (!githubToken) {
      return error("GitHub authentication is required.");
    }

    const repoFullName = await resolveGithubRepoFullName({ ctx, fullName });
    if (!repoFullName) {
      return error("No GitHub repo selected. Provide fullName or set-github-repo.");
    }

    const resolvedState = state ?? "open";
    const pullRequests = USE_MOCKS
      ? getMockGithubPullRequests().filter((pr) =>
          resolvedState === "all" ? true : pr.state === resolvedState
        )
      : await listPullRequests(githubToken, repoFullName, resolvedState);

    return object({ repo: repoFullName, state: resolvedState, pullRequests });
  }
);

server.tool(
  {
    name: "get-github-commits",
    description: "Fetch recent commits for the selected repo",
    schema: z.object({
      fullName: z.string().optional().describe("owner/repo full name"),
      limit: z.number().min(1).max(50).optional(),
    }),
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async ({ fullName, limit }, ctx) => {
    const githubToken = resolveGithubToken(ctx);
    if (!githubToken) {
      return error("GitHub authentication is required.");
    }

    const repoFullName = await resolveGithubRepoFullName({ ctx, fullName });
    if (!repoFullName) {
      return error("No GitHub repo selected. Provide fullName or set-github-repo.");
    }

    const commits = USE_MOCKS
      ? getMockGithubCommits().slice(0, limit ?? 20)
      : await listRepoCommits(githubToken, repoFullName, { limit });

    return object({ repo: repoFullName, commits });
  }
);

server.tool(
  {
    name: "get-github-commit-changes",
    description: "Fetch file changes for a specific commit",
    schema: z.object({
      sha: z.string().describe("Commit SHA or short hash"),
      fullName: z.string().optional().describe("owner/repo full name"),
    }),
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async ({ sha, fullName }, ctx) => {
    const githubToken = resolveGithubToken(ctx);
    if (!githubToken) {
      return error("GitHub authentication is required.");
    }

    const repoFullName = await resolveGithubRepoFullName({ ctx, fullName });
    if (!repoFullName) {
      return error("No GitHub repo selected. Provide fullName or set-github-repo.");
    }

    const details = USE_MOCKS
      ? { ...getMockGithubCommitDetails(), sha }
      : await getCommitChanges(githubToken, repoFullName, sha);

    return object({ repo: repoFullName, commit: details });
  }
);

server.listen().then(() => {
  console.log("Server running");
});
