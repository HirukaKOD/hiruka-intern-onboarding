# BookSwap — Reliability Runbook v0.1

**Author:** Hiruka · **Day 3** · On-call rotation: `#bookswap-oncall` (PagerDuty escalation P1 → P2 at 10 min).

Conventions used throughout:
- **HTTP client timeouts** are per-attempt. **Retries** apply only to *transient* errors
  (network reset, HTTP 5xx, SQL error 40197/40501/49918/1205 deadlock), **never** to 4xx.
- **Backoff** = `min(cap, base · 2^attempt) + jitter`, jitter = `random(0..100 ms)`.
- Circuit breaker states: closed → (failures ≥ threshold) → open → (after cool-down) → half-open.

---

## Failure 1: Azure SQL primary unavailable for 5 minutes

### What the user sees
Reads served from Redis still work (cached books, catalogue page 1). Anything needing SQL —
listing a book, borrowing, loan history — returns a friendly **503 "temporarily unavailable, please
retry"**, not a spinner or a stack trace. Search on a warm cache still returns results.

### Detection
- **Signal:** AI dependency metric — `dependencies | where type == "SQL" | where success == false`
  spikes; specifically alert when SQL dependency **failure rate > 10% over 2 min**.
- Backing signal: Azure SQL platform metric `connection_failed` > 0 and `deadlock`/`errors`.
- Alert **S7-write-down** pages on-call (see alerts.yaml).

### Mitigation in design
- **Per-attempt timeout:** 2000 ms on every SQL call (a query slower than 2 s is treated as failed —
  we do not let threads hang; this directly serves the "DB up but slow at 5 s" discussion prompt).
- **Retry:** max **3 attempts**, `base = 200 ms`, `cap = 2000 ms`, jitter — so waits are ~0.2 s,
  0.4 s, 0.8 s. Transient SQL errors only.
- **Circuit breaker** around the SQL client: opens after **20 failures in 10 s** or ≥ 50% error rate,
  stays **open 30 s**, then half-open admits 1 probe. While open, write endpoints fail fast with 503
  instead of piling up connections (prevents thread/connection exhaustion).
- **Failover:** rely on Azure SQL's built-in HA (automatic failover to the standby replica, typically
  < 60 s). The 5-minute window is longer than a normal failover, so treat as a real incident.
- **Fallback:** reads degrade to cache-only; writes are refused cleanly (no partial writes).
- **Idempotency:** listing creation requires an **`Idempotency-Key`** header (see Failure 3) so that a
  member retrying after the 503 does not create a duplicate book once SQL returns.

### Manual response
1. **On-call engineer** (paged via S7 alert) opens the Azure SQL blade, checks **failover status** and
   region health; confirms the app's circuit breaker is open (AI live metrics).
2. If auto-failover has not completed in 2 min, **manually trigger failover** on the failover group.
3. Post status to `#bookswap-status` and the public status page: "listing/borrowing degraded."
4. Do **not** restart App Service (it's healthy); the fault is downstream.

### Post-incident actions
- File a follow-up to **add a SQL read replica for search** so cold-cache reads survive a primary loss
  (this is the S1 gap from the SLO map).
- Add a synthetic canary that writes+deletes a test listing every minute to detect write-path loss
  faster than user reports.
- Blameless post-mortem within 48 h; check whether the 30 s breaker cool-down was right.

---

## Failure 2: Azure Cache for Redis is down

### What the user sees
**Nothing breaks — it just gets slower.** Every read misses the cache and falls through to Azure SQL.
Search still returns correct results (NFR N2), catalogue pages load, borrowing works. Latency rises;
search may exceed the 800 ms SLO during the spike.

### Detection
- **Signal:** AI dependency `dependencies | where target contains "redis" | where success == false`
  failure rate **> 50% over 1 min**, or Redis platform metric `connectedclients` drops to 0 /
  `errors` spike.
- Backing signal: S1 search-latency burn alert fires as a *symptom*.

### Mitigation in design
- **Cache-aside with fail-open:** a Redis GET/SET is wrapped so that **any Redis error is swallowed and
  treated as a miss** — the request proceeds to SQL. Redis is never on the critical path for
  correctness, only speed. Redis client timeout: **connect 200 ms, command 150 ms** (fail fast; don't
  let a dead cache add latency).
- **No retry on Redis** — retrying a dead cache just adds latency; skip straight to SQL.
- **Circuit breaker** on the Redis client: opens after **10 failures in 5 s**, open **20 s**, so we
  stop even trying Redis while it's down and go straight to SQL, saving the 150 ms probe per call.
- **SQL protection while cache is cold:** enable a short **request-coalescing / single-flight** guard on
  hot keys so a thundering herd of identical `book:{id}` misses collapses into one SQL query, not
  thousands (prevents a cache-stampede outage of SQL).
- **Autoscale headroom:** App Service scales out to absorb the extra SQL round-trips (see Failure 3).

### Manual response
1. **On-call** confirms via alert whether it's the whole cache (reprovision) or a transient blip
   (breaker will recover).
2. If the cache instance is lost, **reprovision Azure Cache for Redis** from IaC and let it re-warm
   naturally (no manual pre-load needed; keys repopulate on read).
3. Watch S1/S3 burn rate; if SQL CPU > 80%, **scale up SQL tier** temporarily.
4. Communicate "search may be slower" on status page — but no data at risk.

### Post-incident actions
- Verify the fail-open path was actually exercised (a chaos test that kills Redis in staging).
- Add **cache pre-warming** for each building's catalogue page 1 after a cold start.
- Review single-flight thresholds.

---

## Failure 3: Sunday tabloid spike — 10× sustained traffic for 4 hours

### What the user sees
The app stays up and responsive. Under the worst bursts, **some writes get a 429 "slow down, retry in
a moment"** (with `Retry-After`), and search may briefly approach the 800 ms edge. New listings keep
being accepted (functional requirement), just occasionally throttled rather than dropped.

### Detection
- **Signal:** Azure Front Door `RequestCount` and App Service `Requests`/sec cross **≥ 5× the 4-week
  baseline** for 5 min; `CpuPercentage > 70%`; Service Bus `ActiveMessageCount` (queue depth) rising.
- Proactive: a **calendar-known event** — we pre-scale before Sunday rather than react.

### Mitigation in design
- **Autoscale (horizontal):** App Service rule — scale out when `CpuPercentage > 65%` for 5 min, add 2
  instances at a time, **max 20 instances**, scale-in when < 35% for 10 min. Because services are
  **stateless**, any instance serves any request (statelessness is what makes this possible).
- **Front Door rate limiting / WAF:** cap per-IP to e.g. **100 requests / min** on write endpoints;
  return **429 + `Retry-After: 5`** rather than letting the origin fall over.
- **Queue as shock absorber:** notification/email/digest work is already async on Service Bus; the
  spike lengthens the queue but does not slow the member's request. Alert on **queue depth > 5,000** or
  **age of oldest message > 10 min** and scale out the worker.
- **Throttling / load shedding:** if SQL DTU saturates, shed *non-essential* work first (defer the
  digest, keep listing/search/borrow).
- **Idempotency (required here):** clients send an **`Idempotency-Key`** (a UUID) on `POST /books`. The
  API stores `(key → result)` for 24 h; a client that retries after a 429/503/timeout **reuses the key**
  and gets the original result back instead of creating a duplicate listing. This is what makes the
  "99.9% success, retryable without duplicates" NFR achievable under a spike.

### Manual response
1. **Ahead of Sunday:** on-call **pre-scales** App Service min instances from 2 → 8, bumps SQL one tier,
   and confirms autoscale max = 20; verifies WAF rate-limit rules are enabled.
2. **During:** watch the health dashboard (RPS, CPU, SQL DTU, queue depth, S1/S3 burn). If autoscale
   hits the 20-instance ceiling and CPU stays > 80%, **raise the ceiling** and scale SQL.
3. If write success (S3) burns fast, tighten the Front Door rate limit to protect the origin.
4. Keep the digest deferred until traffic normalises.

### Post-incident actions
- Compare actual peak RPS to the 10× assumption; recalibrate autoscale numbers.
- Load-test to the *next* expected multiple (e.g. 20×) before the next feature.
- Make pre-scaling a **scheduled** action for known events, not a manual checklist.

---

## Quick-reference table

| Failure | Timeout | Retry | Breaker | Detect on | Idempotency |
|---------|---------|-------|---------|-----------|-------------|
| SQL primary down | 2000 ms/attempt | 3×, 200 ms→2 s, transient only | 20 fails/10 s, open 30 s | SQL dep failure > 10%/2 min | Yes — `Idempotency-Key` on retry |
| Redis down | conn 200 ms / cmd 150 ms | none (fail-open to SQL) | 10 fails/5 s, open 20 s | Redis dep failure > 50%/1 min | n/a |
| 10× spike | (as above) | client honours `Retry-After` | n/a (shed/throttle) | RPS ≥ 5× baseline, CPU > 70% | Yes — `Idempotency-Key` on `POST /books` |
