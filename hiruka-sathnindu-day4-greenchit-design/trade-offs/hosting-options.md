# GreenChit Hosting Trade-off — Decision Table

## Setup

The table compares two feasible Azure architectures for the same GreenChit requirements.

- **Option A — App Service modular monolith:** React assets, ASP.NET Core REST API, and hosted background handlers released as one App Service artifact. Service Bus still separates committed HTTP work from notification/export effects.
- **Option B — Container Apps split:** separately deployed frontend/API, notification worker, and export worker in Azure Container Apps with a container registry and service-specific scaling.

Scores use `1 = poor` and `5 = excellent`. Weights represent the current business importance, not a permanent truth. “Cost” means total cost of ownership for this ten-person team, including engineering and operations—not only the Azure invoice.

## Scored comparison

| Quality attribute | Weight | Option A: score and written justification | Option B: score and written justification | Weighted A | Weighted B |
|---|---:|---|---|---:|---:|
| **Time-to-first-deploy** | **5** | **5 —** The team can use one familiar .NET build, one App Service plan, one slot-swap pipeline, and little container bootstrap work. | **2 —** Registry, images, Container Apps environment, ingress, identity, revisions, and IaC must be production-ready before feature delivery. | 25 | 10 |
| **Operability for a ten-person team** | **5** | **5 —** One health model, deployment unit, telemetry pipeline, authorization implementation, and rollback path reduce on-call cognitive load. | **3 —** Failures can be isolated, but engineers must trace across services, revisions, queues, identities, and separate scaling rules. | 25 | 15 |
| Cost at low traffic | 4 | **4 —** Two P1v3 instances have a fixed cost, but the implementation/operations effort is low and all modules share the same paid capacity. | **2 —** Scale-to-zero can reduce some compute cost, but the production design still needs always-ready API replicas and adds registry, environment, and engineering overhead. | 16 | 8 |
| Authentication and authorization consistency | 4 | **5 —** One API policy and one data boundary enforce claimant/manager/finance/audit rules consistently. | **3 —** Shared libraries or a gateway can help, but separate services can drift in token validation, claims mapping, and record-level authorization. | 20 | 12 |
| Independent deployment and failure isolation | 2 | **2 —** All modules redeploy together, and an unsafe background handler can consume resources needed by the API. | **5 —** Notification and export workers can release, roll back, limit resources, and fail independently of the API. | 4 | 10 |
| Future scaling flexibility | 2 | **3 —** App Service can scale the entire application to four instances, but it cannot add only export or notification capacity. | **5 —** Each service can use a different minimum, maximum, CPU/memory size, and event-driven scale rule. | 6 | 10 |
| **Total** | **22** | **96 weighted points** | **65 weighted points** | **96** | **65** |

Unweighted totals are `24/30` for Option A and `20/30` for Option B. The weighted totals deliberately make the current business priorities visible.

## Decision and rationale

We choose **Option A: App Service modular monolith** for GreenChit v1.

The decision is driven by exactly two dominant attributes: **time-to-first-deploy** and **operability for a ten-person team**. Both have weight 5 because the release deadline is six weeks and the team has limited container/IaC experience. Option B is materially better for independent deployment and future scaling, but those attributes have weight 2 because the expected traffic is low and one team owns the complete product. The highest total supports the choice; it does not make the choice by itself.

## Risks and mitigations

| Accepted risk | Mitigation | Revisit trigger |
|---|---|---|
| Background work harms API resources | Bound worker concurrency, use separate queues/subscriptions, enforce cancellation/timeouts, and alert on API saturation. | Worker compute exceeds API compute by 4× or causes two business-hour incidents. |
| Whole application must redeploy | Use small modules, automated regression tests, staging-slot warm-up, slot swap, and rapid rollback. | Two teams need independent weekly release cadences. |
| Whole application scales together | Autoscale 2–4 instances and measure module resource use. | Sustained traffic exceeds 200 RPS or one module is the measured bottleneck for two review periods. |

## Sensitivity check

If the business later raises **independent deployment** and **future scaling** from weight 2 to weight 5, Option B gains 30 weighted points while Option A gains only 15. That change would narrow or reverse the decision and should trigger a new ADR rather than silently changing ADR-0002.

## Twenty-four-hour re-read change log

**Review date:** 2026-08-11 (to be confirmed during the offline review)  
**Planned disciplined check:** Re-score *Cost at low traffic* using a current Azure Pricing Calculator estimate and measured team setup effort. If the score changes, record the old score, new score, evidence, and whether ADR-0002 is affected. Do not change a cell merely to satisfy the milestone.

