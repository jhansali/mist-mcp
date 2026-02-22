# mist-mcp — Taiga + GitHub MCP server that clears the mist around team performance for non-technical leaders.

This MCP server connects Taiga and GitHub so chat tools can assess both the quality and quantity of delivery with real project context. It also ships a lightweight widget to show the current project mapping.

Built with [`mcp-use`](https://mcp-use.com/docs/typescript/getting-started/quickstart), plus a sprinkle of UI and a dash of Convex.

## What it does

- Authenticates to Taiga (normal username/password) and GitHub (OAuth)
- Fetches user-scoped Taiga projects and GitHub repos
- Lets users set a project + repo mapping via chat tool calls
- Stores mappings by Taiga user id in Convex
- Exposes MCP tools for sprint summaries, GitHub activity, pull requests, and commit diffs

## Getting Started

```bash
pnpm install
pnpm run dev
```

Open [http://localhost:3000/inspector](http://localhost:3000/inspector) with your browser to test your server.

You can start building by editing the entry file. Add tools, resources, and prompts — the server auto-reloads as you edit.

Tip: MCP clients should point at `/mcp` (for example `http://localhost:3000/mcp`), not just the root.

## Config

Copy `.env.example` to `.env` and fill in OAuth values for GitHub and Taiga.

```bash
cp .env.example .env
```

Notes:
- `GITHUB_OAUTH_REDIRECT_URI` should point to `http://localhost:3000/authorize` during local dev.
- `TAIGA_BASE_URL` should be `https://api.taiga.io` for Taiga Cloud.
- `TAIGA_PROJECT_SLUG` should be the slug portion of the Taiga project URL (used as a fallback if no project is selected).
- `MCP_AUTH_ENABLED=false` disables MCP auth for local development. For production, use an OIDC provider (GitHub is not OIDC).
- `GITHUB_DEV_TOKEN` can be used locally when MCP auth is disabled to fetch commits.
- `CONVEX_URL` should point to your Convex deployment (for example `https://happy-animal-123.convex.cloud`) to store per-user project mappings.

## Typical flow

1. Start the server and open the inspector.
2. Run `get-taiga-auth-url` and complete Taiga login in the browser (credentials are not stored).
3. Run `get-github-auth-url` and complete GitHub OAuth.
4. Run `configure-project` to view the current mapping.
5. Use `set-taiga-project` and `set-github-repo` in chat to update the mapping.
6. Use `get-current-sprint`, `get-github-activity`, `get-github-commits`, or `get-github-pull-requests`.

## Available Tools

- `get-connection-status` - Check GitHub + Taiga connection status
- `get-github-auth-url` - Start GitHub OAuth (store a token for API access; callback is `/authorize`)
- `configure-project` - UI widget to view the current Taiga + GitHub mapping
- `get-taiga-projects` - List Taiga projects for the authenticated user
- `set-taiga-project` - Store the selected Taiga project
- `get-github-repos` - List GitHub repos for the authenticated user
- `set-github-repo` - Store the selected GitHub repo (confirm assumed selections)
- `get-taiga-auth-url` - Open a Taiga login URL (credentials are not stored; token only)
- `get-current-sprint` - Read sprint summary + stories
- `get-github-activity` - Read recent GitHub commits
- `get-github-commits` - Read recent commits for the mapped repo
- `get-github-pull-requests` - Read pull requests (open/closed/all)
- `get-github-commit-changes` - Read file diffs for a specific commit

## Widgets

- Project setup widget (`resources/project-setup.tsx`) shows the current Taiga + GitHub mapping and connection status.

## Data storage

Mappings are stored in Convex with this shape:

```
taigaUserId -> { taigaProjectId, taigaProjectSlug, taigaProjectName, githubRepoFullName, githubRepoName }
```

This allows per-user mappings across multiple workspaces.

## Troubleshooting

- If a client can reach `/mcp` but not `/`, make sure the MCP server URL includes `/mcp`.
- If Taiga tools fail, check `TAIGA_BASE_URL` and reconnect via `get-taiga-auth-url`.
- If GitHub repos are empty, confirm OAuth completed and the token was stored (`get-connection-status`).
- If mappings are not persisting, verify `CONVEX_URL`.

## Learn More

To learn more about mcp-use and MCP:

- [mcp-use Documentation](https://mcp-use.com/docs/typescript/getting-started/quickstart) — guides, API reference, and tutorials

## Deploy on Manufact Cloud

```bash
pnpm run deploy
```
