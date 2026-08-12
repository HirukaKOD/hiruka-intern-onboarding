# ADR 0005: Enforce Claim-Level Authorization and Privacy-Safe Observability

## Status

Accepted (date: 2026-08-10)

## Context

- A valid BISTEC login is not sufficient authorization: only the claimant, current line manager, finance, and audit roles may see a given claim, and their permitted actions differ.
- Manager assignments can change, and stale Teams links may be opened later.
- The 99.9% availability and 1.5-second latency objectives require useful logs, metrics, traces, dashboards, and alerts.
- Claim descriptions, receipt URLs, rejection reasons, email addresses, and SAS tokens can contain sensitive or security-critical data.
- Debugging becomes slower if all business context is removed from telemetry.
- We do not yet know the company-wide log-retention standard, so application logs must not inherit the seven-year audit requirement by accident.

## Decision

We validate Microsoft Entra ID tokens in the Claims API and enforce authorization in a central Claim Authorization Policy before every record read, state transition, receipt URL issue, export, or audit query. Authorization uses stable Entra object IDs plus the current manager assignment stored in Azure SQL. Database queries include the authorized claim scope; controllers cannot fetch an unrestricted claim and filter it afterward. Finance and audit permissions are separate roles, and audit access is read-only. Every denial is security-logged without claim content.

We instrument the Web App and Claims API with OpenTelemetry to Application Insights. Logs are structured and may contain `timestamp`, `level`, `requestId`, `traceId`, `routeTemplate`, `statusCode`, `durationMs`, pseudonymous `actorId`, `claimId`, `claimStatus`, and error code. Logs must never contain request/response bodies, descriptions, rejection text, receipt filenames, SAS query strings, tokens, cookies, email addresses, or CSV contents. Query strings are dropped, and dependency URLs are normalized. Operational logs remain hot for 30 days; the SQL Ledger audit record, not application logs, is the seven-year compliance record.

Dashboards track business-hour availability, `POST /claims` p50/p95/p99 latency, upload retry rate, scan age, notification failures, Service Bus DLQ depth, authorization denials, ledger verification, and export failures. Alerts are actionable and link to runbooks.

## Consequences

- **Easier:** One authorization policy prevents controller-by-controller privacy drift and supports a complete negative-test matrix.
- **Easier:** Correlation IDs and normalized dependency traces diagnose performance without exposing claim content.
- **Easier:** Audit retention and diagnostic-log retention have clear, different purposes.
- **Harder:** Engineers cannot search logs for descriptions, filenames, rejection text, or user emails when investigating an incident.
- **Harder:** Pseudonymous IDs require a privileged, audited lookup process when support genuinely needs to contact a user.
- **Uncomfortable:** Some production defects will take longer to reproduce because sensitive payloads are intentionally unavailable; the team accepts this friction rather than creating a second uncontrolled copy of finance data.
- **Different:** Observability schema and redaction tests are treated as production API contracts and reviewed in CI.

## Alternatives considered

- **Rely only on Entra groups/roles:** rejected because group membership cannot determine ownership of one claim or a manager’s current relationship to one claimant.
- **Authorize only in the Web App:** rejected because clients are untrusted and API endpoints could be called directly.
- **Log complete request/response payloads for easier debugging:** rejected because it duplicates sensitive finance data and can leak SAS tokens or receipt metadata.
- **Retain all telemetry for seven years:** rejected because diagnostic data is not the compliance audit record and extended retention increases privacy, cost, and breach impact.

