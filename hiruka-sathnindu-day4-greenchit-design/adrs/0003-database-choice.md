# ADR 0003: Store Transactional Data and Audit History in Azure SQL

## Status

Accepted (date: 2026-08-10)

## Context

- Claims have strongly related data: claimant, manager assignment, receipts, status transitions, rejection reasons, export batches, idempotency results, and audit events.
- A state transition must atomically update the claim, append its audit event, and enqueue an outbox event. Partial success is unacceptable.
- Finance needs deterministic CSV exports and may query approved claims by date, employee, category, and export batch.
- The audit log must be tamper-evident and retained for seven years.
- The team has stronger SQL and relational-modelling skills than Cosmos DB partitioning and consistency-model experience.
- Expected volume is small enough that horizontal partition scale is not a current driver.
- We do not yet know the final finance reporting dimensions, so a queryable relational model is valuable.

## Decision

We use Azure SQL Database General Purpose, provisioned 2 vCore, zone-redundant, with Entra-only administration and managed-identity application access. Claims use normalized relational tables with foreign keys and optimistic concurrency (`rowversion`). The audit history uses an append-only Azure SQL Ledger table. The application writes claim state, audit event, idempotency response, and transactional-outbox row in one database transaction.

Automatic ledger digests are written outside the database to immutable Azure Storage. Audit rows and digest evidence are retained for seven years. Point-in-time restore, long-term retention, monthly ledger verification, and a quarterly restore exercise are operational requirements.

## Consequences

- **Easier:** ACID transactions preserve claim, audit, idempotency, and event consistency.
- **Easier:** Foreign keys, joins, and SQL export queries fit the data shape and current team skills.
- **Easier:** Ledger tables and externally stored digests provide evidence of tampering without creating a custom hash-chain implementation.
- **Harder:** Schema changes require reviewed migrations, backward-compatible deployments, and care around long-held locks.
- **Harder:** Independent microservices would initially share one database boundary and could not own separate persistence without a migration.
- **Uncomfortable:** Zone redundancy and seven-year evidence retention have a continuing cost even at low transaction volume, and the team must test restores and digest verification rather than assuming the managed service makes compliance automatic.
- **Different:** Scale is primarily vertical/read-optimized until a measured partitioning need appears.

## Alternatives considered

- **Azure Cosmos DB:** rejected because the claim workflow is relational and transactional across several records, while reporting/export queries do not have one obvious partition key. Cosmos DB would require new partitioning skills and likely duplicate read models without a demonstrated global-scale need.
- **Azure SQL without Ledger:** rejected because an ordinary audit table can be altered by a sufficiently privileged database principal and does not satisfy the tamper-evident requirement by itself.
- **Cosmos DB plus a separate immutable audit store:** rejected because two persistence technologies increase operational burden and cross-store consistency risk for a low-volume v1.

