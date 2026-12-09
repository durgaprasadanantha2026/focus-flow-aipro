Here is the rewritten `README.md`—cleaned up with crisp formatting, clear sections, a quick-reference table, and exact technical accuracy so it reads like a polished, production-ready repository guide.

```markdown
# AI Chat

A user-scoped AI chat application built on the **Freebuff API** and deployed on **Freebuff Sites** with **Sign in with Freebuff** authentication and **Cloudflare D1** persistence.

## Overview
* **User-Scoped Conversations:** Full sidebar history (create, rename, delete) isolated strictly to the signed-in user.
* **Real-Time Streaming:** Server-Sent Events (SSE) streamed replies rendered safely as Markdown (raw HTML stripped; external links open in new tabs).
* **Response Controls:** Switch between allowlisted models, stop generation mid-stream (preserving partial output), and regenerate replies.
* **Usage Guardrails:** Enforces per-user daily UTC message limits, context history caps, and maximum output tokens.
* **Single-File Customization:** Branding, assistant instructions, allowed models, limits, and starter suggestions are configured in `src/shared/config.ts`.

---

## Quick Start

```bash
bun install
bun run dev        # Starts http://localhost:5173 with local D1 (Miniflare)
bun run build      # Builds dist/client (assets) and dist/ai_chat/index.js (Worker)

```

### Local Development Behavior

* When running on `localhost` without `FREEBUFF_CLIENT_ID`, the app signs you in as a **loopback-only local development user** and seeds one sample conversation.
* If `FREEBUFF_API_KEY` is not yet configured, the app displays a setup card with a link to generate a key and automatically unlocks once the key is detected.

---

## Configuration (`src/shared/config.ts`)

Customize the app from `src/shared/config.ts` without modifying Worker or UI internals:

* **Identity:** `name` and `tagline`
* **Behavior:** Assistant `system` prompt
* **Models:** `MODELS` (drives both the frontend model picker and backend allowlist) and `DEFAULT_MODEL`
* **Limits:** `DAILY_MESSAGE_LIMIT`, `MAX_MESSAGE_CHARS`, `MAX_CONTEXT_MESSAGES`, and `MAX_OUTPUT_TOKENS`
* **Onboarding:** Empty-chat starter `suggestions`

---

## API Key & Environment Setup

The Worker authenticates with the Freebuff API using `FREEBUFF_API_KEY` from its server environment. Because this is a live credential that draws from the owner's prepaid balance:

* **Keep it strictly server-side:** Never ask for the key in chat, print/log it, commit it to Git, or expose it in browser code. The Worker only reports a boolean indicating whether a key is present.
* **Local Environment (`.env`):** Store `FREEBUFF_API_KEY` in `.env` (see `.env.example`, ignored by Git). **Do not create a `.dev.vars` file**, as Wrangler stops reading `.env` when `.dev.vars` exists.
* **Obtaining & Funding a Key:** Create and fund a key at [freebuff.com/account/api](https://freebuff.com/account/api) (or in **Freebuff Desktop → Account → Developer API**, which can write `.env` directly). Configure a monthly spend limit named after this app as a hard ceiling alongside the app's daily user limits.
* **Freebuff Cloud & Sites:**
* **Freebuff Cloud:** Add `FREEBUFF_API_KEY` as a project secret (injected into `.env.local` on the next turn).
* **Freebuff Sites:** Deploy once first, then set `FREEBUFF_API_KEY` under **Sites → Secrets** (or via `sites_set_secret`).



### Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `FREEBUFF_API_KEY` | Yes | — | Live server-side Freebuff API key (`fb_live_…`). |
| `FREEBUFF_BASE_URL` | No | `https://freebuff.com/api/v1/paid` | Base URL for the OpenAI-compatible Freebuff API. |
| `FREEBUFF_CLIENT_ID` | Deployed | Loopback dev user | Enables Sign in with Freebuff authentication. |

---

## Freebuff API Integration Details

* **Endpoint & Auth:** OpenAI-compatible `POST {base}/chat/completions` (`model`, `messages`, `max_tokens`, optional `stream`) with `Authorization: Bearer fb_live_…`.
* **Streaming Capability Check:** `GET {base}/models` (unauthenticated) exposes `capabilities.streaming`. Sending `stream: true` to a non-streaming model returns `400`, so `src/worker/ai.ts` verifies capabilities first and returns the full response in one chunk when streaming is unsupported.
* **Supported Modalities:** Text chat only; unknown request fields, images, audio, and embeddings are rejected.
* **Billing & Error Mapping:** Requests are billed from the owner's prepaid balance by token usage; API refusals cost nothing. `ai.ts` maps `{ "error": { "code", "message" } }` responses (`401 invalid_api_key`, `402 insufficient_funds`, `403 key_disabled/model_not_allowed`, `404 model_not_found`, `429 rate_limit/spend_limit`, `503` unavailable) into clear user-facing messages.

---

## Deploying to Freebuff Sites

> **Important:** **Sign in with Freebuff** is mandatory on deployed sites so unauthenticated visitors cannot spend the site owner's API credits.

1. Run `sites_create`, then attach a D1 database named `DB` via `sites_add_storage`.
2. Enable authentication via `sites_enable_auth` (pass `http://localhost:5173` as the local origin during development; copy the development variables into `.env` to test real accounts locally).
3. Build and deploy:
```bash
bun run build

```


Deploy using `sites_deploy` with `deploy.json`.
4. Add `FREEBUFF_API_KEY` in **Sites → Secrets** (the app shows the setup card until this secret is set).

---

## Project Architecture

```text
src/
├── shared/
│   └── config.ts               # App identity, system prompt, model allowlist, limits, suggestions
├── worker/                     # Hono backend API
│   ├── ai.ts                   # Freebuff API client, streaming check, error mapping
│   ├── auth.ts                 # Sign in with Freebuff & loopback-only development user
│   ├── db.ts                   # D1 schema initialization (runs on first request)
│   ├── seed.ts                 # Sample conversation seeder for local development
│   └── routes/
│       ├── account.ts          # GET /me (capabilities & daily usage) and GET /models
│       ├── chat.ts             # Turn handling, quota checks, SSE streaming, partial reply saving
│       └── conversations.ts    # List, rename, and delete user conversations
├── app/                        # React frontend
│   ├── pages/
│   │   └── Chat.tsx            # Thread view and message composer
│   ├── lib/
│   │   ├── stream.ts           # SSE stream parser
│   │   └── turn.ts             # Preserves in-flight reply state across / to /c/:id navigation
│   └── components/
│       ├── Markdown.tsx        # Safe Markdown renderer (no raw HTML, links open in new tab)
│       └── ui.tsx              # UI primitives
└── styles.css                  # Design tokens, reply typography, squircle corner-shape styles

```

---

## Security & Operational Guardrails

* **Authentication & Tenant Isolation:** Every `/api/*` endpoint requires an authenticated user and scopes all D1 queries by `owner_sub`.
* **Origin Enforcement:** State-mutating requests must originate from the same origin.
* **Request & Quota Caps:** The Worker rejects models outside `MODELS`, caps message inputs at `MAX_MESSAGE_CHARS`, sends at most `MAX_CONTEXT_MESSAGES` of history, limits replies to `MAX_OUTPUT_TOKENS`, and enforces `DAILY_MESSAGE_LIMIT` per user per UTC day (stopped and regenerated turns count toward the limit; API refusals do not).
* **Loopback-Only Dev Auth:** The mock development user activates exclusively on loopback origins and is disabled in production deployments.
* **Cache Headers:** Personalized API responses include `Cache-Control: private, no-store`.

```

## Screenshots

![Landing hero](docs/screenshots/landing.png)

![Landing models section](docs/screenshots/landing-models.png)

![App focus view](docs/screenshots/app-focus.png)

![App AI tutor view](docs/screenshots/app-tutor.png)

![Mobile tutor view](docs/screenshots/mobile-tutor.png)

```
