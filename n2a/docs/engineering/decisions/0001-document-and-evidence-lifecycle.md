# ADR 0001: Documentation and evidence lifecycle

Date: 2026-11-06. Status: accepted as a maintenance rule. Scope: N2A-Center documentation and local source preservation.

## Context

Platform/API documentation already exists. Recent UI and runtime work added dated plans and local test evidence, but these lacked a shared index and several files were untracked. A dated deployment journal can be mistaken for a current runbook. Ignored `runs/` evidence is not preserved by a Git commit. The project owner explicitly requires a maintainable long-term project with before/after/pending changes and local Git history.

## Alternatives

1. Keep adding prose to one growing integration file: simple initially, poor discovery and ambiguous historical/current status.
2. Move all docs into a new tree: large link churn, duplicate migration effort and disruption to the existing documentation site.
3. Keep existing canonical locations, add a registry/index/current ledger and explicit update/evidence rules.

## Decision

Choose option 3. Preserve architecture/API/design contracts in place. Add a Chinese team entry and current status ledger; dated records preserve their historical scope. Add a lightweight registry, local validation and a root workflow. Preserve the current mixed work in a clearly labeled local checkpoint, then commit documentation governance separately. Do not publish without authorization.

## Consequences and verification

Maintainers update affected contracts with code and report test scope separately. Role ownership must become named ownership in actual reviews. Shared artifact storage, remote backup and required GitHub checks remain separate work. Local link checks and archive verification establish file integrity, not semantic correctness or product acceptance.

See the [maintenance contract](../maintenance.md), [status ledger](../../../../planning/STATUS.md) and [document registry](../../../../engineering-docs.json). No application, Agent or runtime contract changes in this ADR.
