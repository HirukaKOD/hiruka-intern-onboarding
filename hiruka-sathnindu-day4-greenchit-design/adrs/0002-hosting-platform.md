# ADR 0002: Host GreenChit as an App Service Modular Monolith

## Status

Accepted (date: 2026-08-10)

## Context

- A ten-person team with limited container and Infrastructure-as-Code experience must release GreenChit in six weeks.
- Expected traffic is low: fewer than 50 claim submissions in a peak hour and well below 200 requests per second.
- The business values time-to-first-deploy, consistent authorization, and low operational burden more than independent feature deployment.
- Production must achieve 99.9% availability during BISTEC business hours and must support safe deployments.
- Receipt uploads can reach 50 MB per claim; they must not consume application memory or hold a request open.
- We do not yet know whether notification/export work will require independent scaling after adoption.
- The scored comparison in `trade-offs/hosting-options.md` gives App Service the stronger weighted result because delivery speed and operability are the dominant attributes.

## Decision

We host GreenChit as one ASP.NET Core 8 modular-monolith application on Azure App Service Premium v3 (`P1v3`). The React/TypeScript Web App is built into and served by the same release artifact; REST endpoints and hosted background handlers run in the ASP.NET Core process. Production uses a minimum of two zone-redundant instances, health checks, autoscale up to four instances, and separate staging and production deployment slots. Blob uploads bypass the application through user-delegation SAS URLs. Modules communicate through explicit in-process interfaces and Service Bus events, so a future extraction does not require changing the public API first.

We reconsider this decision when any trigger remains true for two review periods: sustained traffic exceeds 200 RPS; one workload needs more than four times another workload’s compute; teams require independent release cadences; or a background handler threatens API availability despite resource limits.

## Consequences

- **Easier:** One build, deployment, rollback, security model, and telemetry pipeline supports the six-week delivery target.
- **Easier:** Record-level authorization and SQL transactions stay consistent across claims, approvals, audit, and exports.
- **Easier:** Deployment slots permit warm-up and swap-based releases with rapid rollback.
- **Harder:** A defect or memory leak in a background handler can affect the API process; handlers require concurrency limits, cancellation, and health monitoring.
- **Harder:** Every feature change redeploys the entire application, and modules cannot scale independently.
- **Uncomfortable:** The two-instance Premium v3 baseline costs more than a single low-tier instance, even when GreenChit is idle; this cost is accepted to remove an avoidable single-process availability risk.
- **Different:** The team will not gain production microservice/container experience inside this v1 project; a separate proof of concept is needed for training.

## Alternatives considered

- **Azure Container Apps with separate frontend/API, notification worker, and export worker:** rejected for v1 because container build, registry, environment, service-to-service auth, distributed tracing, and IaC overhead reduce delivery confidence at the expected scale. It remains the leading option when independent scaling or ownership becomes dominant.
- **Azure Functions only:** rejected because direct receipt workflow coordination, long-tail integrations, and consistent record-level authorization are clearer in the web application; function cold-start and execution-model complexity add risk without a current scale benefit.
- **Single App Service instance:** rejected because an instance restart would create an unnecessary availability gap against the business-hours objective.

