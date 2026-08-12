# ADR 0001: Record Architecture Decisions in the Repository

## Status

Accepted (date: 2026-08-10)

## Context

- GreenChit has architecture-significant constraints covering Azure hosting, identity, data storage, privacy, audit integrity, and external integrations.
- The ten-person team must make a working internal release in six weeks. Verbal decisions will be forgotten or repeatedly reopened under that pressure.
- New engineers and reviewers need to understand not only what was selected but also the forces and rejected alternatives that made the selection reasonable.
- Some decisions will become wrong as claim volume, team skills, or compliance policy changes. We need a history that explains when and why a replacement occurred.
- We do not yet know which v1 decisions will be revisited first.

## Decision

We record every architecture-significant GreenChit decision as a numbered Markdown ADR under `adrs/`. Each ADR uses the sections **Status**, **Context**, **Decision**, **Consequences**, and **Alternatives considered**. An accepted ADR is immutable except for spelling or link corrections. A changed decision receives a new ADR that marks the old ADR `Superseded by ADR-XXXX` and links both records. ADRs are reviewed in the same pull request as the related design or code change.

## Consequences

- **Easier:** New team members can recover the decision history from the repository without relying on the original authors.
- **Easier:** Reviewers can challenge forces, trade-offs, and uncomfortable consequences before code makes a decision expensive to reverse.
- **Harder:** Authors must spend time writing and reviewing a short ADR before implementing significant changes.
- **Harder:** The team must resist rewriting history when a decision later appears incorrect.
- **Different:** Architecture review becomes a version-controlled engineering activity rather than a meeting-only activity.

## Alternatives considered

- **Store decisions only in meeting notes:** rejected because notes are difficult to discover, rarely linked to code, and do not consistently record consequences or alternatives.
- **Maintain one continuously edited architecture document:** rejected because later edits erase the original context and make superseded decisions difficult to trace.
- **Use tickets only:** rejected because tickets are useful for work tracking but may be closed, moved, or inaccessible to future repository readers.

