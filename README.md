# MCP Server built with mcp-use

This is an MCP server project bootstrapped with [`create-mcp-use-app`](https://mcp-use.com/docs/typescript/getting-started/quickstart).

## Getting Started

First, run the development server:

```bash
pnpm install
pnpm run dev
```

Open [http://localhost:3000/inspector](http://localhost:3000/inspector) with your browser to test your server.

You can start building by editing the entry file. Add tools, resources, and prompts — the server auto-reloads as you edit.

## Config

Copy `.env.example` to `.env` and fill in OAuth values for GitHub and Taiga.

```bash
cp .env.example .env
```

Notes:
- `GITHUB_OAUTH_REDIRECT_URI` should point to `http://localhost:3000/authorize` during local dev.
- `TAIGA_BASE_URL` should be `https://api.taiga.io` for Taiga Cloud.
- `TAIGA_PROJECT_SLUG` should be the slug portion of the Taiga project URL.
- `TAIGA_GITHUB_REDIRECT_URI` should point to `http://localhost:3000/oauth/taiga/github/callback` for GitHub-based Taiga login.
- `MCP_AUTH_ENABLED=false` disables MCP auth for local development. For production, use an OIDC provider (GitHub is not OIDC).
- `GITHUB_DEV_TOKEN` can be used locally when MCP auth is disabled to fetch commits.

## Available Tools

- `get-connection-status` - Check GitHub + Taiga connection status
- `get-taiga-auth-url` - Start Taiga OAuth
- `connect-taiga-normal` - Login to Taiga using username/password env vars
- `get-current-sprint` - Read sprint summary + stories
- `get-github-activity` - Read recent GitHub commits
- `get-feature-progress` - Widget-backed feature progress summary

## Learn More

To learn more about mcp-use and MCP:

- [mcp-use Documentation](https://mcp-use.com/docs/typescript/getting-started/quickstart) — guides, API reference, and tutorials

## Deploy on Manufact Cloud

```bash
pnpm run deploy
```
