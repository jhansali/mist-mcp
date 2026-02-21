import { randomUUID } from "node:crypto";
import { oauthCustomProvider, type OAuthProvider } from "mcp-use/server";

type StoredToken = {
  accessToken: string;
  refreshToken?: string;
  tokenType?: string;
  expiresAt?: string;
};

type GithubOAuthConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scopes: string[];
  authorizeUrl: string;
  tokenUrl: string;
};

type TaigaGithubConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  authorizeUrl: string;
};

const githubConfig: GithubOAuthConfig = {
  clientId: process.env.GITHUB_OAUTH_CLIENT_ID ?? "",
  clientSecret: process.env.GITHUB_OAUTH_CLIENT_SECRET ?? "",
  redirectUri: process.env.GITHUB_OAUTH_REDIRECT_URI ?? "",
  scopes: (process.env.GITHUB_OAUTH_SCOPES ?? "repo read:user").split(" "),
  authorizeUrl:
    process.env.GITHUB_OAUTH_AUTHORIZE_URL ??
    "https://github.com/login/oauth/authorize",
  tokenUrl:
    process.env.GITHUB_OAUTH_TOKEN_URL ??
    "https://github.com/login/oauth/access_token",
};

const taigaBaseUrl = process.env.TAIGA_BASE_URL ?? "https://api.taiga.io";
const taigaAuthType = process.env.TAIGA_AUTH_TYPE ?? "github";

const taigaGithubConfig: TaigaGithubConfig = {
  clientId: process.env.TAIGA_GITHUB_CLIENT_ID ?? "",
  clientSecret: process.env.TAIGA_GITHUB_CLIENT_SECRET ?? "",
  redirectUri: process.env.TAIGA_GITHUB_REDIRECT_URI ?? "",
  authorizeUrl: "https://github.com/login/oauth/authorize",
};

const tokenStore = new Map<string, StoredToken>();
const stateStore = new Map<string, { userId: string; createdAt: number }>();

function tokenKey(provider: "taiga", userId: string): string {
  return `${provider}:${userId}`;
}

export function getStoredToken(provider: "taiga", userId: string): StoredToken | undefined {
  return tokenStore.get(tokenKey(provider, userId));
}

export function setStoredToken(provider: "taiga", userId: string, token: StoredToken): void {
  tokenStore.set(tokenKey(provider, userId), token);
}

export function createOAuthState(userId: string): string {
  const state = randomUUID();
  stateStore.set(state, { userId, createdAt: Date.now() });
  return state;
}

export function consumeOAuthState(state: string): string | null {
  const entry = stateStore.get(state);
  if (!entry) return null;
  stateStore.delete(state);
  return entry.userId;
}

export function githubOauthProvider(): OAuthProvider | undefined {
  if (!githubConfig.clientId || !githubConfig.clientSecret || !githubConfig.redirectUri) {
    return undefined;
  }

  return oauthCustomProvider({
    issuer: "https://github.com",
    jwksUrl: "https://token.actions.githubusercontent.com/.well-known/jwks",
    authEndpoint: githubConfig.authorizeUrl,
    tokenEndpoint: githubConfig.tokenUrl,
    scopesSupported: githubConfig.scopes,
    verifyToken: async (token) => {
      const res = await fetch("https://api.github.com/user", {
        headers: {
          authorization: `Bearer ${token}`,
          accept: "application/vnd.github+json",
          "user-agent": "mcp-app",
        },
      });

      if (!res.ok) {
        throw new Error("Invalid GitHub token");
      }

      const payload = await res.json();
      return { payload };
    },
    getUserInfo: (payload) => ({
      userId: String(payload.id),
      email: (payload.email as string | undefined) ?? undefined,
      name: (payload.name as string | undefined) ?? undefined,
      username: (payload.login as string | undefined) ?? undefined,
      picture: (payload.avatar_url as string | undefined) ?? undefined,
    }),
  });
}

export function getGithubAccessTokenHint(): string {
  return githubConfig.clientId ? "GitHub OAuth is configured." : "GitHub OAuth is not configured.";
}

export function getTaigaAuthHint(): string {
  if (taigaAuthType === "normal") {
    return process.env.TAIGA_USERNAME && process.env.TAIGA_PASSWORD
      ? "Taiga normal auth is configured."
      : "Taiga normal auth is not configured.";
  }

  return taigaGithubConfig.clientId
    ? "Taiga GitHub auth is configured."
    : "Taiga GitHub auth is not configured.";
}

export function buildTaigaGithubAuthorizeUrl(state: string): string | null {
  if (!taigaGithubConfig.clientId || !taigaGithubConfig.redirectUri) {
    return null;
  }

  const url = new URL(taigaGithubConfig.authorizeUrl);
  url.searchParams.set("client_id", taigaGithubConfig.clientId);
  url.searchParams.set("redirect_uri", taigaGithubConfig.redirectUri);
  url.searchParams.set("scope", "user:email");
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeTaigaGithubCode(code: string): Promise<StoredToken> {
  const res = await fetch(`${taigaBaseUrl}/api/v1/auth`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      type: "github",
      code,
    }),
  });

  if (!res.ok) {
    throw new Error(`Taiga GitHub login failed: ${res.status}`);
  }

  const payload = (await res.json()) as {
    auth_token?: string;
    refresh?: string;
    token_type?: string;
  };

  if (!payload.auth_token) {
    throw new Error("Taiga login did not return auth_token.");
  }

  return {
    accessToken: payload.auth_token,
    refreshToken: payload.refresh,
    tokenType: payload.token_type,
  };
}

export async function loginTaigaNormal(): Promise<StoredToken> {
  const username = process.env.TAIGA_USERNAME;
  const password = process.env.TAIGA_PASSWORD;

  if (!username || !password) {
    throw new Error("TAIGA_USERNAME or TAIGA_PASSWORD is missing.");
  }

  const res = await fetch(`${taigaBaseUrl}/api/v1/auth`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      type: "normal",
      username,
      password,
    }),
  });

  if (!res.ok) {
    throw new Error(`Taiga normal login failed: ${res.status}`);
  }

  const payload = (await res.json()) as {
    auth_token?: string;
    refresh?: string;
    token_type?: string;
  };

  if (!payload.auth_token) {
    throw new Error("Taiga login did not return auth_token.");
  }

  return {
    accessToken: payload.auth_token,
    refreshToken: payload.refresh,
    tokenType: payload.token_type,
  };
}

export function shouldUseTaigaNormalAuth(): boolean {
  return taigaAuthType === "normal";
}
