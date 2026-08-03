# BookSwap — Observability Plan

**Author:** Hiruka · **Day 3** · Stack: Application Insights (metrics + traces), Azure Monitor Logs
(logs). Every SLO in `slo/slo-map.md` maps to at least one alert in `observability/alerts.yaml`.

Guiding rule: **alert on metrics, debug with logs, root-cause with traces.**

## Setup

### Logs — Azure Monitor Logs
- **Schema:** structured JSON per event. Every log line carries `requestId`, `memberId` (opaque UUID),
  `route`, `status`, `durationMs`, `event`. Audit events (`auth.failed`, `loan.created`,
  `loan.returned`) are first-class (satisfies NFR N8).
- **Retention:** 30 days hot in the workspace; audit events exported to immutable storage for 1 year.
- **Redaction rules (PII):** a telemetry initializer runs **before** anything is sent. It **drops**
  request/response bodies, **strips** `Authorization`, cookies, `phone`, `address`, `email`. We log
  `memberId` (UUID) — never contact details. This is the direct control for security finding T2.

### Metrics — Application Insights
- Auto-collected: `requests` (name, resultCode, duration, success), `dependencies` (SQL, Redis,
  Service Bus, Blob).
- Custom: `notif.delivery.ms` (event→push), `idempotency.replay.count`, `listing.create.result`.

### Traces — Application Insights distributed tracing
- End-to-end spans mobile → API → SQL/Redis/Blob/Service Bus, correlated by `operation_Id` = our
  `requestId`.
- **Sample rate:** 100% of failed/slow (>800 ms) requests (fixed-rate on errors), **10% adaptive** of
  successful traffic — full fidelity where it matters, cost control on the happy path.

## Signal catalogue (all three pillars, ≥ 2 each)

| # | Pillar | Source | What it answers | Sample query / metric |
|---|--------|--------|-----------------|-----------------------|
| 1 | Metric | AI `requests` | Search latency p95 | `requests \| where name=="GET /books" \| summarize percentile(duration,95) by bin(timestamp,1m)` |
| 2 | Metric | AI `requests` | Listing creation success rate (S3) | `requests \| where name=="POST /books" \| summarize sr=100.0*countif(success)/count() by bin(timestamp,5m)` |
| 3 | Metric | Service Bus | Email/digest queue depth & oldest-message age | Azure Monitor metric `ActiveMessageCount`, `Message age` on the `notifications` queue |
| 4 | Log | AI `traces` | Auth failures with member + request id (S8) | `traces \| where customDimensions.event=="auth.failed" \| project timestamp, customDimensions.memberId, customDimensions.requestId` |
| 5 | Log | AML | Audit reconcile — loan events have required fields (S8) | `AppEvents \| where Name in ("loan.created","loan.returned") \| where isempty(tostring(Properties.requestId)) or isempty(tostring(Properties.memberId))` (expect 0 rows) |
| 6 | Trace | AI dependencies | Where a slow request spent its time across SQL/Redis | `dependencies \| where operation_Id == "<id>" \| project target,type,duration \| order by duration desc` |
| 7 | Trace | AI | Slow-request breakdown p95 by dependency | `dependencies \| summarize percentile(duration,95) by type` |

## Results Summary

| Metric | Target | Achieved |
|--------|--------|----------|
| SLOs covered by an alert | 100% | 100% — S1–S8 each map to ≥1 alert (see alerts.yaml) |
| Alerts with a clear runbook link | 100% | 100% — every alert links to `reliability/runbook.md#…` |
| Dashboards for ops | 1 health, 1 business | 2 — Health (RPS, CPU, SQL DTU, Redis, queue depth, error rate) + Business (listings/day, borrows, DAU, digest sends) |

## Alert proposal

| Alert | Condition | Severity | Notification | Runbook |
|-------|-----------|----------|--------------|---------|
| Search SLO burn (S1) | 2xx-under-800ms ratio < 99% over 5 min (fast burn) | Sev2 | Pager + Teams | reliability/runbook.md#failure-2 |
| Listings write down (S3/S7) | `POST /books` 5xx rate > 1% over 3 min | Sev1 | Pager (page in ≤3 min → NFR N7) | reliability/runbook.md#failure-1 |
| SQL dependency failing | SQL dep failure rate > 10% over 2 min | Sev1 | Pager + Teams | reliability/runbook.md#failure-1 |
| Redis dependency down | Redis dep failure rate > 50% over 1 min | Sev2 | Teams (degraded, not down) | reliability/runbook.md#failure-2 |
| Traffic spike | RPS ≥ 5× 4-week baseline for 5 min OR CPU > 70% | Sev2 | Pager + Teams | reliability/runbook.md#failure-3 |
| Queue backlog | Service Bus `ActiveMessageCount` > 5000 OR oldest msg > 10 min | Sev3 | Teams | reliability/runbook.md#failure-3 |
| Auth-bypass (S5) | any 2xx on a protected route with `auth.validated == false` | Sev1 | Pager (security) | security/review.md |
| Audit gap (S8) | query #5 returns > 0 rows over 15 min | Sev3 | Teams | security/review.md |

## What we are deliberately NOT alerting on

1. **Individual 4xx errors** (400/401/404) — these are normal client behaviour (a user misttypes,
   a token expires). We alert on the *rate* of 5xx and on auth-bypass, not on every rejected request,
   or we'd page ourselves to death.
2. **Email digest lateness** — it's best-effort (S4 tier). A late weekly digest is a Teams note at
   most, never a page.
3. **Single slow request** — one 900 ms search is noise; we alert on the *SLO burn rate* over a window,
   not point outliers.
4. **CPU spikes that autoscale absorbs** — if CPU crosses 65% but autoscale adds instances and latency
   holds, that's the system working, not an incident.

## PII posture (explicit)
Nothing that could identify a member beyond their opaque `memberId` UUID is logged, traced, or placed
on a queue. Request bodies, `Authorization` headers, emails, phones, and addresses are redacted at the
telemetry initializer **before** egress. Member/loan HTTP responses set `Cache-Control: no-store`.
