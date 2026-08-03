# BookSwap — Day 3 Quality Attribute Plan

Proving the Day 2 BookSwap design is ready for **200 buildings + a Sunday tabloid spike (10× RPS)**.
No code changes — this is the reliability / security / observability case for the design, plus the
gaps that would have to be fixed.

## Repository layout

```
bookswap-quality/
├── slo/
│   └── slo-map.md            # NFR -> SLI/SLO table, error-budget policy, honest "out of budget"
├── reliability/
│   └── runbook.md            # 3 failures with concrete timeout/retry/backoff numbers + idempotency
├── security/
│   ├── review.md             # 7-category review, BOLA path, PII-via-logs, missing rate limit
│   ├── threats.csv           # every finding: category, severity, mitigation, owner
│   └── zap-baseline-report.html  # OWASP ZAP baseline passive scan (regenerate cmd inside review.md)
├── observability/
│   ├── plan.md               # logs/metrics/traces, dashboards, alert proposal, PII redaction
│   └── alerts.yaml           # every SLO (S1..S8) mapped to a protecting alert
└── README.md
```

## The through-line

Read them in order — each feeds the next:
1. **slo-map.md** turns every NFR into a measured SLI and a committed SLO with an error budget.
2. **runbook.md** shows how the design survives the three failures the budgets care about.
3. **review.md / threats.csv** finds where a member (or a stolen token) could break the rules.
4. **plan.md / alerts.yaml** makes all of it observable — every SLO has an alert, every alert a runbook.

## Honest headline
The **search-latency SLO (S1)** is the one we would miss today: with a cold Redis at 10× RPS and no
SQL read replica, search falls through to a single SQL primary and blows past 800 ms. The fix (read
replica + cache pre-warm) is named in slo-map.md §4 and runbook.md Failure 1/2 — flagged, not hidden.

## Reproduce the checks
```bash
# ZAP baseline (needs Docker + the Day 2 mock running)
npx @stoplight/prism-cli mock hiruka-day2-bookswap-openapi.yaml --port 4010 &
docker run --rm -t -v "$PWD:/zap/wrk" ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t http://host.docker.internal:4010 -r zap-baseline-report.html
```
