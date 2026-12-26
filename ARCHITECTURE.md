# Architecture

```text
Browser ── HTTP ──> API ──────────────> SQLite
   │                 │                   users, tokens, balls,
   │                 │                   predictions, chat
   └── WebSocket ─> Hub <── Simulator ──> persist delivery
                      │
                      └── broadcast ball to connected fans
Simulator ── async enrichment ──> LLM provider
API ── intent classification ──> LLM provider
```

## Delivery lifecycle

The simulator emits one delivery every three seconds. Each delivery has a database-generated increasing sequence, innings, over index, legal-ball flag, runs, wicket, batter, bowler and commentary. Legal balls determine overs and run rate. Wides add runs without advancing the over. Each innings ends after 120 legal deliveries or ten wickets.

The server stores the ball and settles completed overs before broadcasting. The hub sends a ball to every connected peer. A client reconnects with its last received sequence. The upgrade handler queries later rows in ascending order and queues them before registering live delivery on the same event loop. The client ignores duplicate sequences.

## Data model

The shared `public/insights.js` module aggregates deliveries into batting, bowling and over statistics. The API exposes the current scorecard, and the browser uses the same calculations for live charts and recent innings.

* **users** holds an email, display name, password hash and server-assigned role.
* **tokens** holds a token digest, user ID and expiry.
* **balls** holds immutable delivery facts and asynchronously updated commentary. The sequence is the primary key.
* **predictions** has a unique user, match, innings and over combination, a bucket, points and settlement state.
* **chat** holds the author, match, message and timestamp.

## Prediction lifecycle

The API computes the next unstarted over from legal deliveries. It rejects stale or duplicate picks. When the sixth legal ball arrives, it totals all runs in the over, compares bucket positions and records points. Rankings aggregate the stored points.

## AI and fallback

Commentary is broadcast immediately using a factual local sentence. A configured LLM can enrich it in a separate request, which produces a commentary update. The live score never waits for the provider. The provider classifies chat and question intent. Supported answers use database values and unknown questions receive a capability explanation. A local filter and intent matching provide a fallback when the provider is unavailable.

## Trade-offs

SQLite and the hub share one process for simple ordered replay and deployment. Multiple processes would need a coordinated simulator, durable shared storage and a pub/sub layer. The native WebSocket implementation supports server messages, ping and close. Slow peers are disconnected when their output queue grows beyond the configured limit, and can recover via replay.

The demo is a synthetic match. Batting order and delivery patterns are simplified. The simulator cycles through innings indefinitely for evaluation. A production cricket feed would require official scoring rules, match lifecycle events and provider reconciliation.

## Scaling

At 100,000 connected fans, connection memory, outbound bandwidth and event-loop fan-out dominate. Split clients across WebSocket gateways, distribute events through Redis pub/sub, persist deliveries in PostgreSQL and elect one simulator leader. Keep the durable sequence log as the replay authority. Add bounded replay pages, monitoring, backpressure and load tests across gateways.
