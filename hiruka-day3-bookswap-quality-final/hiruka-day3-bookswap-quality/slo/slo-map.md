# BookSwap — SLI/SLO Map

**Author:** Hiruka · **Day 3** · Scope: 200 buildings, Sunday tabloid spike (10× RPS, 4 h sustained).

The system of record is Azure SQL; the diagram and storage choices are unchanged from Day 2.
This map turns each non-functional requirement into something an on-call engineer could actually
query and page on.

## 1. NFR inventory

| # | NFR (Day 2 + Day 3) | User-visible behaviour |
|---|---------------------|------------------------|
| N1 | Catalogue search fast at scale | A member searches and gets results quickly even on tabloid Sunday |
| N2 | Search still useful with a cold/absent cache | Search never returns an error just because Redis is empty or down |
| N3 | Listing creation reliable + retryable | "List my book" almost never fails, and a retry never creates a duplicate |
| N4 | In-app notification is timely | Borrow request reaches the owner within ~2 s |
| N5 | Auth on every non-public endpoint | An unauthenticated call is rejected, never served |
| N6 | Token lifetime bounded | A stolen token stops working within an hour |
| N7 | Listings-endpoint outage detected fast | Ops knows within 3 minutes that "list a book" is down |
| N8 | Audit completeness | Every auth failure and loan create/return is traceable to a member + request |
| N9 | Privacy | A member never sees another member's address/phone/loan history |

## 2. SLI / SLO table

All windows are **rolling** unless stated. "AI" = Application Insights; "AML" = Azure Monitor Logs.

| # | SLI definition (plain + queryable) | Measurement source | SLO target | Window | Error budget |
|---|-------------------------------------|--------------------|-----------|--------|--------------|
| S1 | % of `GET /books` requests that return 2xx **and** complete in < 800 ms | AI `requests` table, `name == "GET /books"` | ≥ 99% | 28 d | 1% of requests (≈ slow/failed budget) |
| S2 | % of `GET /books` requests returning 2xx (availability, independent of latency) | AI `requests` | ≥ 99.5% | 28 d | 0.5% |
| S3 | % of `POST /books` requests that return 2xx (listing creation success) | AI `requests`, `name == "POST /books"` | ≥ 99.9% | 28 d | 0.1% (≈ 43 min/mo of total failure) |
| S4 | % of borrow-request notifications delivered to the owner within 2 s of the event | AI custom metric `notif.delivery.ms` (event enqueue → push ack) | ≥ 95% | 7 d | 5% (async, best-effort tier) |
| S5 | Count of 2xx responses on a protected endpoint served **without** a validated JWT | AI `requests` joined to custom dim `auth.validated` | = 0 (100% enforced) | 28 d | 0 — hard control, any breach is an incident |
| S6 | % of issued tokens whose `exp − iat` ≤ 3600 s | Entra token policy config check (synthetic probe hourly) | 100% | 7 d | 0 |
| S7 | Availability of the listings write path (`POST /books` returns 2xx or 429, not 5xx) | AI `requests` + Front Door metrics | ≥ 99.9% | 28 d | 0.1% |
| S8 | % of loan create/return + auth-failure events that have a structured log line carrying `requestId` **and** `memberId` | AML reconcile: `count(events)` vs `count(logs with both fields)` | ≥ 99.99% | 28 d | 0.01% |

Notes on why these targets, not "99.9 everything":
- **S1 is 99%, not 99.9%** — search is read-heavy and cache-assisted; a 1% slow-tail on tabloid
  Sunday is tolerable and cheaper than over-provisioning SQL read replicas for a p99.9.
- **S3/S7 are 99.9%** — listing creation is a *write* a member emotionally invests in; failure here
  is far more damaging than a slow search, so it earns a tighter budget.
- **S4 is 95% over 7 d** — notifications are explicitly best-effort/async; holding them to 99.9%
  would force synchronous delivery and defeat the queue.
- **S5 and S6 have a zero budget** — they are security controls, not performance targets; you don't
  get to "fail 0.1% of auth checks."

## 3. Error budget policy

**The rule:** each SLO has an error budget = `100% − SLO`. While budget remains, the team ships
features freely. When a budget is **exhausted** within its window:

1. **Feature deploys to the affected path freeze.** For S1/S2/S3/S7 that means no new endpoints or
   schema changes to the books service until the budget recovers — only reliability/perf work and
   fixes ship.
2. **A reliability item goes to the top of the next sprint** (e.g. add a SQL read replica, raise
   autoscale ceiling) and is tracked to done, not just filed.
3. **S5/S6/S8 breaches are treated as incidents, not budget spend** — they trigger the runbook
   immediately regardless of window.

**Who owns the decision:** the **engineering lead** (or SRE on-call lead) makes the freeze call,
with the **product owner** informed — because the freeze trades roadmap for reliability and that's a
joint business decision. The on-call engineer can invoke it provisionally during an active incident.

## 4. Out of budget right now — the honest bet

**S1 (search under 800 ms at 10× RPS with a cold cache) is the one I would bet we cannot meet today.**
When Redis is cold or evicted during the Sunday spike, every search falls through to Azure SQL; at
10× RPS across 200 buildings there is currently **no read replica**, so SQL becomes the bottleneck and
p99 search latency will blow past 800 ms until the cache re-warms. We would burn the S1 budget within
the first spike. The fix (a SQL read replica for search + cache pre-warming) is named in the runbook
but is not in place yet — so S1 is aspirational until then, and I'm flagging it rather than pretending.

## 4. Out of budget right now

I would not confidently claim that the catalogue search SLO can be met
during the 10× Sunday traffic spike when Redis is cold or unavailable.
In that situation, most search requests would fall back to Azure SQL,
which may become a bottleneck and cause more than 1% of requests to exceed
800 ms. The design requires load testing, query optimisation, suitable
indexes, cache pre-warming, and potentially a read replica before this SLO
can be considered achievable.
