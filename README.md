# Krikbuzz Live

A mobile-first cricket match centre with a continuously simulated India–Australia match, ordered live deliveries, fan predictions, chat and a grounded match assistant.

## Match centre features

* Live over tracker and match metrics, including run rate, projected score, wickets remaining and boundaries.
* Commentary filters for all deliveries, boundaries and wickets.
* Batting and bowling scorecards, with a selector for recent completed innings.
* Run progression and runs-per-over charts with selectable ranges.
* Dark and light themes saved on the device.
* Follow match to receive in-page wicket alerts while the page is open.

## Run locally

Use Node.js 22.13 or later. Node 24 is recommended.

1. Copy `.env.example` to `.env` if you want to customize settings.
2. Run `npm start`.
3. Open http://localhost:3000.

There are no third-party runtime dependencies or install steps. The server creates `data/krikbuzz.sqlite` on first start and seeds an in-progress innings, sample fan rankings and chat. A new delivery arrives every three seconds. Innings alternate indefinitely. The database survives restarts.

## Accounts and AI

Create a fan account in the interface. To test administration locally, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, then register those exact credentials. Use a unique password. Existing accounts retain their role. No shared administrator is shipped.

For live LLM enrichment, set `LLM_API_KEY`, `LLM_BASE_URL` and `LLM_MODEL` to an OpenAI-compatible chat completion service. Without a key, commentary and answers use deterministic scorecard templates and chat uses a local word filter. With a key, commentary is enriched asynchronously, chat is classified and questions are classified into supported scorecard intents. The answer itself is assembled from stored statistics. Provider failures fall back to local behavior. LLM access incurs provider usage charges.

## Test

Run `npm run check` to check JavaScript syntax and referenced page assets. GitHub Actions runs this check and the contract tests on pushes to main and pull requests.

Run `npm test`. The contract test starts an isolated in-memory server, checks authentication and permissions, prediction uniqueness, moderation and rate limits, and verifies a delivery reaches 50 WebSocket clients followed by ordered replay. It requires local loopback networking.

## Feature status

| Feature | Status |
| --- | --- |
| M1 Accounts and roles | Implemented |
| M2 Persistent deliveries and scorecard | Implemented |
| M3 WebSocket fan-out and ordered replay | Implemented, single process |
| M4 Over predictions and rankings | Implemented |
| M5 Match chat and moderation | Implemented, optional LLM classifier |
| M6 Commentary and grounded Q&A | Implemented, optional LLM provider |
| M7 Responsive interface and accessible controls | Implemented |
| G1 Redis multi-instance pub/sub | Planned |
| G2 LLM innings highlights | Planned |
| Bonus PWA | Installable shell and last saved scorecard |
| Bonus wicket notifications and voice | Planned |

## API

All write operations except signup and login require a bearer token where indicated. JSON responses use the paths from the round brief.

| Method | Path | Input |
| --- | --- | --- |
| GET | `/api/health` | |
| POST | `/api/auth/signup` | email, password, name |
| POST | `/api/auth/login` | email, password |
| GET | `/api/auth/me` | bearer token |
| GET | `/api/matches` | |
| GET | `/api/matches/demo/balls?since=0` | exclusive sequence cursor |
| GET | `/api/matches/demo/scorecard` | current innings aggregates |
| GET | `/api/matches/demo/snapshot` | recent innings and latest sequence for initial load |
| WS | `/ws?matchId=demo&since=0` | exclusive sequence cursor |
| POST | `/api/matches/demo/predictions` | innings, over, bucket, bearer token |
| GET | `/api/matches/demo/leaderboard` | |
| GET / POST | `/api/matches/demo/chat` | POST text, bearer token |
| POST | `/api/matches/demo/ask` | question |
| POST | `/api/matches/demo/simulate` | admin bearer token |

Prediction `over` is zero-based. Buckets are `0-5`, `6-10` and `11+`. A correct pick earns 10 points, an adjacent bucket earns 3 and the remaining bucket earns 0. Only the next unstarted over accepts picks.

## Deployment

### Vercel frontend with a persistent backend

When `BACKEND_URL` is absent, Vercel serves a read-only simulated preview. Scores advance every three seconds and the assistant answers from the generated scorecard. This preview uses clock-derived deliveries and polling. Accounts, shared predictions, chat and WebSocket fan-out require the connected backend.

The live simulator needs an always-on process and durable storage. Vercel Functions use an ephemeral filesystem, so running the SQLite server directly there can fail or lose data.

1. Deploy this repository as a Node web service on an always-on host. The included `render.yaml` is a Render Blueprint with a persistent disk. Render's disk requires a paid service plan. Alternatively run `npm start` on a host with a persistent volume and set `DB_PATH` to a file on that volume.
2. Confirm the backend's public `/api/health` returns `{"status":"ok"}` and that its WebSocket endpoint is reachable.
3. Import the repository into Vercel. Add `BACKEND_URL` in the Vercel project's Production environment variables, using the backend's public HTTPS origin, for example `https://your-service.onrender.com`.
4. Redeploy. The Vercel build serves the static frontend and proxies HTTP API calls to the backend. The browser connects directly to the backend WebSocket.

Without `BACKEND_URL`, the Vercel frontend displays a setup notice. The variable is read by the API functions at runtime. A hosted backend is required for shared live data, predictions and chat.

### Standalone server

Run `npm start` on an always-on Node host with a persistent volume. Set `PORT` to the host-provided port and `DB_PATH` to a file on the mounted volume. Configure WebSocket upgrades on the host proxy. Use HTTPS for public deployments and PWA support. Keep one application replica with SQLite. The simulator must remain running. The included Dockerfile supports container hosting with a volume mounted at `/app/data`.

Serverless functions without persistent storage or long-lived WebSockets cannot host this version directly. For multiple replicas, move persistence to PostgreSQL and coordinate simulation and broadcasts through Redis.

## AI usage log

| Tool | Use | Review |
| --- | --- | --- |
| OpenAI Codex | Initial implementation, stadium SVG, tests and documentation | Local contract test and browser preview |

## Walkthrough notes

The server writes each delivery before broadcasting it. Reconnecting clients supply their last sequence and receive all later deliveries in order. The model receives delivery facts for commentary and selects supported intents for Q&A. Numeric answers come from database aggregates. At 100,000 fans, a single process and its outbound connections become the bottleneck. Use partitioned WebSocket gateways, Redis pub/sub, a single simulator leader and PostgreSQL.

## Submission

Publish the repository and deploy the always-on service from your own hosting accounts. Confirm the public URL works in an incognito window and remains available through the evaluation period. Review the source and run the tests before the walkthrough.

Three-line description

> Krikbuzz Live is a mobile-first cricket centre with live scores, commentary, predictions, chat and match Q&A.  
> Node.js, SQLite and WebSockets power an ordered, persistent feed with optional LLM enrichment.  
> Next, I would add Redis-backed gateways and PostgreSQL for larger crowds.
