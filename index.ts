import { MCPServer, error, object, text, widget } from "mcp-use/server";
import { z } from "zod";
import { analyzeFeatureProgress } from "./lib/analysis";
import { loadFeatureSnapshot } from "./lib/data";
import {
  buildTaigaGithubAuthorizeUrl,
  consumeOAuthState,
  createOAuthState,
  exchangeTaigaGithubCode,
  getGithubAccessTokenHint,
  getStoredToken,
  getTaigaAuthHint,
  githubOauthProvider,
  loginTaigaNormal,
  setStoredToken,
  shouldUseTaigaNormalAuth,
} from "./lib/auth";
import { getGithubRepoHint, listCommits } from "./lib/github";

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
  if (!AUTH_ENABLED && process.env.GITHUB_DEV_TOKEN) return process.env.GITHUB_DEV_TOKEN;
  return null;
}

server.app.get("/oauth/taiga/github/callback", async (c) => {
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
    const token = await exchangeTaigaGithubCode(code);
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

    return object({
      github: {
        connected: Boolean(resolveGithubToken(ctx)),
        hint: getGithubAccessTokenHint(),
        repo: getGithubRepoHint(),
      },
      taiga: {
        connected: Boolean(taigaToken),
        hint: getTaigaAuthHint(),
      },
    });
  }
);

server.tool(
  {
    name: "get-taiga-auth-url",
    description: "Get the GitHub OAuth URL to connect Taiga for the authenticated user",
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

    if (shouldUseTaigaNormalAuth()) {
      return error(
        "Taiga is configured for normal auth. Use connect-taiga-normal to log in."
      );
    }

    const state = createOAuthState(userId);
    const url = buildTaigaGithubAuthorizeUrl(state);

    if (!url) {
      return error("Taiga GitHub auth is not configured. Check environment variables.");
    }

    return object({
      url,
      instructions:
        "Open this URL to authorize GitHub for Taiga. The server will store the token after redirect.",
    });
  }
);

server.tool(
  {
    name: "connect-taiga-normal",
    description: "Login to Taiga using username/password from environment variables",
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

    if (!shouldUseTaigaNormalAuth()) {
      return error("Taiga normal auth is not enabled. Set TAIGA_AUTH_TYPE=normal.");
    }

    try {
      const token = await loginTaigaNormal();
      setStoredToken("taiga", userId, token);
      return object({ status: "connected" });
    } catch (err) {
      return error(
        `Taiga normal login failed: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    }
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
      return error("Taiga is not connected. Run get-taiga-auth-url or connect-taiga-normal.");
    }

    const snapshot = await loadFeatureSnapshot({
      featureName: feature,
      useMocks: USE_MOCKS,
      taigaToken,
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

    const commits = USE_MOCKS
      ? (await loadFeatureSnapshot({
          featureName: feature,
          useMocks: true,
        })).commits
      : await listCommits(githubToken, feature);

    return object({
      commits,
    });
  }
);

server.tool(
  {
    name: "get-feature-progress",
    description: "Summarize progress for a feature using Taiga and GitHub data",
    schema: z.object({
      feature: z.string().describe("Feature name to analyze"),
    }),
    widget: {
      name: "feature-progress",
      invoking: "Analyzing sprint and GitHub activity...",
      invoked: "Feature analysis ready",
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async ({ feature }, ctx) => {
    const userId = resolveUserId(ctx);
    const taigaToken = userId ? getStoredToken("taiga", userId)?.accessToken : undefined;
    if (!USE_MOCKS && !taigaToken) {
      return error("Taiga is not connected. Run get-taiga-auth-url or connect-taiga-normal.");
    }
    const githubToken = resolveGithubToken(ctx);
    if (!githubToken) {
      return error("GitHub authentication is required.");
    }

    const snapshot = await loadFeatureSnapshot({
      featureName: feature,
      useMocks: USE_MOCKS,
      taigaToken,
      githubToken,
    });

    const analysis = analyzeFeatureProgress(snapshot);

    return widget({
      props: analysis,
      output: text(analysis.summary),
    });
  }
);

server.listen().then(() => {
  console.log("Server running");
});
