# GreenChit — Architecture Design Pack

**Author:** Hiruka Sathnindu  
**Decision date:** 2026-08-10  
**Status:** Submission candidate  
**Architecture:** Azure App Service modular monolith with Azure SQL

## Executive summary

GreenChit is an internal expense-reimbursement system for BISTEC staff. Staff create claims and attach receipt images; line managers approve, reject, or request more information; finance exports approved claims to SharePoint for payroll; and auditors inspect a tamper-evident seven-year record of every state change. The design uses Microsoft Entra ID for single sign-on, an ASP.NET Core application on Azure App Service, Azure SQL Database with ledger tables, private Azure Blob Storage, Azure Service Bus for reliable background work, Microsoft Teams with email fallback, and Microsoft Graph for SharePoint export.

The v1 architecture is deliberately a modular monolith. It keeps deployment and operations simple for a ten-person team and a six-week release target while preserving internal component boundaries that can be split later. The most important performance decision is to upload receipts directly from the browser to Blob Storage before the final `POST /claims`; therefore, the tap-to-confirm transaction contains only validation and one SQL transaction and can meet the 1.5-second p95 target.

## Assumptions and resolved ambiguities

1. Receipt files start uploading in the background when the user selects them. The **Submit** button is enabled only after all files are uploaded and marked clean. This makes the stated 1.5-second submit target physically achievable even when a claim contains 50 MB of receipts.
2. “Request more information” returns a `Submitted` claim to `Draft` and records the manager’s reason in the audit ledger. The supplied status list has no separate `MoreInfoRequested` state.
3. A Teams Adaptive Card notifies the manager and opens an authenticated GreenChit review page. The approval itself is submitted to the Claims API with an Entra access token; an unauthenticated webhook action cannot change claim state.
4. The seven-year retention requirement applies to audit events. Receipt retention remains a finance-policy setting and is not silently assumed to be seven years.
5. “Availability 99.9%” is measured only during the stated business-hours window. Planned maintenance outside that window is still communicated and controlled.

## 1. System Context

GreenChit is used by four BISTEC roles: staff members submit and track claims, line managers review claims belonging to their direct reports, finance users export approved claims, and audit users inspect immutable state-transition history. GreenChit trusts Microsoft Entra ID for identity and group claims; delegates receipt uploads to private Azure Blob Storage using short-lived user-delegation SAS URLs; sends Teams notifications with Microsoft Graph email fallback; and writes approved-claim CSV files to a SharePoint folder watched by the existing payroll automation. Every request is authenticated, and every claim read or mutation is authorized against the claim’s claimant, current line manager, finance role, or audit role.

## 2. Containers (C4 Level 2)

![GreenChit C4 container diagram](diagrams/container-diagram.png)

Editable source: [`diagrams/container-diagram.drawio`](diagrams/container-diagram.drawio)  
SVG export: [`diagrams/container-diagram.svg`](diagrams/container-diagram.svg)

### Container and external-system catalogue

| Element | Type and technology | Responsibility |
|---|---|---|
| Web App | Browser application; React, TypeScript, PWA assets served by App Service | Provides claim entry, background/resumable receipt upload, status views, manager review, finance export, and audit views. Keeps only encrypted browser-session draft metadata; receipt bytes go directly to Blob Storage. |
| Claims API | Server application; ASP.NET Core 8 plus hosted background services on Azure App Service Premium v3, minimum two zone-redundant instances | Exposes JSON APIs, validates Entra tokens, enforces record-level authorization, runs the claim workflow, issues scoped upload URLs, records ledger audit entries, publishes outbox messages, delivers notifications, and creates exports. |
| Azure SQL | Azure SQL Database General Purpose, provisioned 2 vCore, zone-redundant; relational and ledger tables | Stores claims, receipt metadata, manager assignments, idempotency keys, transactional outbox records, and an append-only ledger audit history. |
| Blob Storage | Azure StorageV2, private ZRS block blobs; `incoming`, `clean`, and `quarantine` containers | Stores receipt images. Accepts direct block uploads only through claim-scoped, short-lived user-delegation SAS URLs. Public access is disabled. |
| Service Bus | Azure Service Bus Standard topic `claim-events`; duplicate detection and DLQs enabled | Decouples the commit path from Teams/email delivery and SharePoint export. Supports retry, duplicate suppression, and operator recovery from dead-letter queues. |
| Key Vault | Azure Key Vault accessed by managed identity | Holds the Teams webhook secret and other configuration that cannot use managed identity. No storage account keys are issued to the application. |
| Application Insights | Azure Monitor Application Insights and Log Analytics; OpenTelemetry | Collects redacted logs, traces, metrics, SLO measurements, dependency failures, and alert signals without recording claim descriptions or SAS tokens. |
| Microsoft Entra ID | External identity provider; OIDC/OAuth 2.0 | Authenticates BISTEC users and issues access tokens containing stable user and role/group identifiers. |
| Malware Scanning | Microsoft Defender for Storage malware scanning on upload | Scans new receipt blobs and records clean or malicious results. Suspect files remain quarantined and cannot be viewed by managers. |
| Teams webhook | Microsoft Teams Adaptive Card webhook | Delivers a claim summary and an authenticated deep link to the assigned line manager. |
| Email fallback | Microsoft Graph mail endpoint | Sends a manager notification when Teams delivery exhausts its retry budget. |
| SharePoint folder | BISTEC finance SharePoint document library | Receives versioned CSV exports through Microsoft Graph using a deterministic export filename. |
| Payroll automation | Existing external payroll process | Watches the SharePoint folder and reads each approved-claim CSV once. |

### Important container relationships

Every diagram arrow uses a verb-led label and names its protocol. The most important relationships are:

| Source | Relationship | Destination |
|---|---|---|
| Web App | Authenticates the user `[OIDC/OAuth 2.0 over HTTPS]` | Microsoft Entra ID |
| Web App | Submits commands and reads authorized views `[JSON/HTTPS + Entra JWT]` | Claims API |
| Web App | Uploads receipt blocks `[HTTPS + user-delegation SAS]` | Blob Storage |
| Claims API | Reads/writes claims, audit ledger, and outbox `[TDS/TLS]` | Azure SQL |
| Claims API | Issues scoped upload delegation and verifies blob metadata `[Azure SDK/HTTPS]` | Blob Storage |
| Claims API | Publishes and consumes claim events `[AMQP/TLS]` | Service Bus |
| Claims API | Posts manager cards `[HTTPS webhook]` | Teams webhook |
| Claims API | Sends fallback mail and writes exports `[Microsoft Graph/HTTPS]` | Email fallback / SharePoint folder |
| Claims API | Emits redacted telemetry `[OpenTelemetry/HTTPS]` | Application Insights |

## 3. Components (C4 Level 3) for the Claims API

![GreenChit Claims API component diagram](diagrams/02-component-diagram.png)

### Component catalogue

| Component | Responsibility |
|---|---|
| API Endpoints | Defines versioned REST endpoints, validates request shape and file-count limits, requires `Idempotency-Key` on state-changing requests, and maps application results to HTTP responses. |
| Token Authentication | Validates Entra JWT issuer, audience, signature, expiry, and tenant before a request reaches business logic. |
| Claim Authorization Policy | Enforces per-claim access: claimant owns the claim; manager must match the current assignment; finance sees approved/export data; audit has read-only audit access. Deny is the default. |
| Claims Service | Creates drafts, validates category/date/amount/description, finalizes submitted claims, serves claimant status views, and coordinates receipt readiness. |
| Receipt Service | Creates deterministic receipt IDs, issues 15-minute write-only SAS URLs, verifies block-blob size/type/hash and scan status, and prevents more than five files or 10 MB per file. |
| Approval Workflow | Implements allowed state transitions, optimistic concurrency, manager actions, rejection/request-more-info reasons, and the `Approved` to `Paid` transition. |
| Audit Ledger Service | Writes one append-only SQL Ledger event for every accepted transition with actor, UTC timestamp, prior state, new state, reason, correlation ID, and transaction ID. |
| SQL Repositories | Encapsulates parameterized SQL access and uses one transaction for claim state, audit event, idempotency result, and outbox event. |
| Outbox Publisher | Polls committed outbox rows, publishes deterministic message IDs to Service Bus, and marks published rows. Repeated publishes are safe. |
| Notification Handler | Consumes `claim.submitted`, resolves the current manager, sends a Teams card, retries transient failures, and sends Graph email after the Teams retry budget is exhausted. |
| Export Handler | Consumes `claim.export.requested`, queries an immutable export snapshot, creates CSV with invariant escaping/encoding, and writes it to SharePoint using an idempotent filename. |

### State-transition rules

| Current state | Command | Next state | Required actor / rule |
|---|---|---|---|
| Draft | Submit | Submitted | Claimant; 1–5 receipts are uploaded, scan-clean, and within size limits |
| Submitted | Approve | Approved | Current line manager only |
| Submitted | Reject | Rejected | Current line manager; non-empty rejection reason required |
| Submitted | Request more information | Draft | Current line manager; non-empty reason required |
| Approved | Mark paid | Paid | Finance or trusted payroll integration; export reference required |

No client may set a status directly. The Approval Workflow owns all transitions, and the database transaction writes the new state and its audit/outbox records atomically.

## 4. Reading order

1. Read the **System Context** paragraph to identify users, external dependencies, and the privacy boundary.
2. Open the **Container Diagram** from left to right: people enter through the Web App; the Web App calls the Claims API or uploads directly to Blob Storage; the Claims API persists to SQL and uses Service Bus for slow background work; external systems sit outside the GreenChit boundary.
3. Use the container table to confirm the technology and single responsibility of every runtime element.
4. Open the **Component Diagram** and zoom into the Claims API. Follow an HTTP command through API Endpoints, authentication, record-level authorization, a domain service, SQL Repositories, Audit Ledger Service, and the Outbox Publisher.
5. Read [`diagrams/sequence-submit-approve.md`](diagrams/sequence-submit-approve.md) to see the time-ordered happy path and the receipt-upload error path. Lifeline names intentionally match the Level 2 diagram.
6. Read ADRs in numeric order. ADR-0002 and ADR-0003 explain the hosting and database choices; ADR-0004 and ADR-0005 close the receipt-security and privacy/observability risks.
7. Finish with [`trade-offs/hosting-options.md`](trade-offs/hosting-options.md), then record genuine peer feedback in the review document during the paired review.

## Non-functional requirement traceability

| Requirement | Design response | Verification |
|---|---|---|
| Submit confirmation under 1.5 s p95 | Receipts upload before final submit; final command performs one SQL transaction and writes an outbox row instead of waiting for Teams/SharePoint. | Azure load test at office-Wi-Fi latency; p95 of `POST /claims` below 1.5 s over rolling 28 days. |
| Up to 5 × 10 MB with intermittent connectivity | Browser uses deterministic block IDs, resumable block-blob upload, bounded exponential retry with jitter, and an idempotent completion call. | Interrupt the network during blocks 2–4; reconnect; verify no duplicated blob and successful completion. |
| 99.9% during business hours | Minimum two zone-redundant App Service instances, zone-redundant SQL, ZRS Storage, Service Bus retries/DLQ, health probes, and slot-based deployment. | Synthetic submit/read probe every minute; business-hour availability SLI at least 99.9%. |
| Tamper-evident audit retained 7 years | Append-only Azure SQL Ledger audit table; automatic digests written to immutable storage; seven-year retention policy; audit verification job. | Monthly ledger verification plus restore-and-verify exercise; alert on any failed digest verification. |
| Claim privacy | Entra authentication plus record-level authorization on every query/command; private storage; short-lived single-blob SAS; no PII or SAS in logs. | Automated claimant/manager/finance/audit authorization matrix and negative tests; quarterly access review. |

## What this design will NOT do in v1

GreenChit v1 will not perform OCR, automatically classify expenses, integrate directly with the payroll database, support external/non-BISTEC identities, provide a native mobile application, allow multi-level approval chains, convert currencies, or split features into independently deployed microservices. Finance will continue to initiate exports, and payroll will continue to read CSV files from SharePoint. These boundaries protect the six-week delivery target; new needs must be captured in a requirement and an ADR before changing the architecture.

## References

- [Azure App Service reliability](https://learn.microsoft.com/en-us/azure/reliability/reliability-app-service)
- [Azure App Service deployment slots](https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots)
- [Azure SQL Ledger overview](https://learn.microsoft.com/en-us/sql/relational-databases/security/ledger/ledger-overview)
- [Azure SQL zone redundancy](https://learn.microsoft.com/en-us/azure/azure-sql/database/high-availability-sla-local-zone-redundancy)
- [Azure Storage shared access signatures](https://learn.microsoft.com/en-us/azure/storage/common/storage-sas-overview)
- [Azure Service Bus duplicate detection](https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection)
- [Azure Service Bus dead-letter queues](https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues)
