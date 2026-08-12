# ADR 0004: Upload Receipts Directly to Private Blob Storage and Scan Before Submission

## Status

Accepted (date: 2026-08-10)

## Context

- A claim may contain five files of 10 MB each and must survive intermittent connectivity.
- Proxying 50 MB through the API would increase memory, bandwidth, timeout, and 1.5-second submission risks.
- Receipt files are untrusted input and could contain malware or misleading MIME metadata.
- Privacy requires that a receipt cannot be guessed or read by an unrelated claimant, manager, or external user.
- Managers should never open an unscanned file.
- We do not yet know the final corporate retention period for receipt images; it may differ from the seven-year audit-event requirement.

## Decision

We store receipts as private Azure StorageV2 block blobs in claim-scoped paths using three logical containers: `incoming`, `clean`, and `quarantine`. Public access and shared-key authorization are disabled. The Claims API uses managed identity to issue a user-delegation SAS that permits only create/write to one deterministic blob path, expires after 15 minutes, and grants no list, read, or delete permission.

The Web App uploads deterministic 4 MiB blocks, resumes missing blocks after reconnection, and completes with an idempotent receipt ID. The API enforces 1–5 files, verifies a maximum committed size of 10 MB per file, checks allowed extensions and magic bytes, records the SHA-256 hash and ETag, and never trusts the client-supplied content type.

Microsoft Defender for Storage scans every new blob. A receipt remains `PendingScan` and the claim remains `Draft` until the clean result is recorded. Clean files become manager-readable through a separate, short-lived read-only SAS issued only after claim authorization. Malicious or failed-scan files remain quarantined and create an audit/security event. Storage lifecycle/immutability settings for receipts are activated only after Finance approves the receipt-retention policy.

## Consequences

- **Easier:** Large files bypass App Service and can resume without restarting the entire claim.
- **Easier:** Short-lived single-blob delegation limits the effect of a leaked upload URL.
- **Easier:** Managers cannot accidentally download unscanned receipt content.
- **Harder:** The UI and API must coordinate draft IDs, block progress, completion, scan status, expiry, and idempotent retries.
- **Harder:** Support staff need a safe quarantine and false-positive recovery procedure.
- **Uncomfortable:** A legitimate claimant can upload successfully but still be prevented from submitting while malware scanning is delayed or unavailable. The system must show `Scanning receipts` rather than falsely confirming submission.
- **Different:** The 1.5-second SLI starts at the final `POST /claims`, after required receipt uploads are clean; the UI makes this boundary visible by disabling Submit until readiness.

## Alternatives considered

- **Upload through the Claims API:** rejected because it couples 50 MB file transfer and intermittent networks to API capacity and submission latency.
- **Use long-lived container-level SAS URLs:** rejected because they grant broader, longer access and make a leaked token much more damaging.
- **Allow submission before scan result:** rejected because a manager could be notified before content is safe, and later quarantine would complicate an already-started approval.
- **Rely only on file extension/MIME validation:** rejected because those values are attacker-controlled and do not detect malicious content.

