# Engineering maintenance contract

Status: active process contract, established 2026-11-06. Owners are roles until named in a change review; this file does not appoint individuals or enable GitHub protections.

Start at the [team index](../../../planning/README.md), [current capability/change ledger](../../../planning/STATUS.md), and [documentation registry](../../../engineering-docs.json). The existing [contribution guide](../../CONTRIBUTING.md) and [benchmark version policy](../VERSIONING.md) continue to apply.

## Canonical responsibilities

| Kind | Location | Maintenance rule |
| --- | --- | --- |
| Current architecture and contracts | `docs/platform/`, `docs/api/`, Chinese `infra/content/` | Update with the implementation. State compatibility, security, failure behavior and evidence limits. Chinese Harbor and English integration references describe the same behavior. |
| Design requirements | `design-system/MASTER.md` | Normative, not proof that every renderer conforms. Material, reading order, interaction, accessibility and visual acceptance belong here. |
| Current status | Root `planning/STATUS.md` | State what existed, what changed, what is verified and what remains. Link evidence instead of copying logs. |
| Decisions | `docs/engineering/decisions/` | Record context, options, decision, consequences, status and replacement. Accepted design does not mean implemented capability. |
| Dated plans and implementation records | Root `planning/YYYY-MM-DD/` | Historical context remains readable. Add corrections and successor links; do not rewrite past failures into successes. |
| Raw evidence/builds | `runs/` (ignored) | Local, potentially sensitive, not a shared archive. Promote only reviewed/redacted artifacts and a manifest. |

Descriptive docs explain running code. Normative docs specify requirements; if code violates a requirement, record a defect, not a silent rewrite of the requirement. Proposed designs remain labeled proposed. The registry controls document lifecycle (`active`, `proposed`, `historical`, `superseded`), not software acceptance. The status ledger controls delivery claims.

`reviewed_at` records the registry/scope review date. It is not a claim that every API statement was revalidated or that an application was tested on that date.

## Before changing a module

Inspect branch/status/diff and preserve unrelated work. State the problem and scope. Identify affected contracts and owners. Use a separate checkout/worktree for concurrent source work; a UI variant is only presentation isolation. Changes to execution authority, receipts, shared state ownership, persistent schema or evaluation boundaries require an ADR; cosmetic changes do not.

Small reversible changes need a short change note, not a new bureaucracy. Use the [change template](change-template.md) for cross-layer work. Keep only applicable sections.

## Required updates by change class

| Change | Required documents and meaningful verification |
| --- | --- |
| UI/layout/interactions | Design requirements + UI variant contract if affected; same-data/same-viewport critical states, keyboard/large text/failure; shared state/permissions stay unchanged |
| Runtime/API/schema/authority | API contract + Chinese Harbor + English integration reference; compatibility, stale revisions, idempotency, partial failure, unknown outcomes, migrations/rollback where applicable |
| Agent/prompt/tool contract | Agent contract + integration docs; real model evidence separately from deterministic fixtures; no evaluator-answer injection |
| Task/evaluator | Task package and evaluation docs, task-set identity; disclose comparability changes, keep prior results immutable |
| Infra/dependency/deployment | Operations/integration docs, pins/upstream record; readiness, process recovery, secrets handling and actual launch/termination behavior |
| Docs only | Registry/links/status checks, manual semantic review; no need to rerun unrelated model workloads |

Each change records the baseline, behavior before/after, rationale, files/components, checks actually run, limitations, and next gate. CI green does not prove product acceptance. Review authority changes separately from styling even if they share a delivery milestone.

## Verification and evidence

Use four evidence classes: **unit/integration**, **deterministic replay**, **live model**, **device/longitudinal**. Results do not substitute for each other. A task score may exclude failed turns; publish both. Historical logs remain historical and cannot be reported as tests rerun for a later commit.

A shareable evidence manifest contains source commit (and dirty patch identity when relevant), UI id/revision/build hash, Runtime/Agent/task/evaluator identities, dependency/image pins, environment summary, exact command or scenario, start/end, outcome, limitations, artifact location and SHA-256. Never place keys, cookies, operator tokens or hidden evaluator data in public artifacts. Hashing a secret does not make the original artifact safe to publish.

Preserve failed as well as successful evidence. Source text/Markdown and small reviewed fixtures go in Git; binaries and large logs go in approved artifact storage with access/retention decisions. This project currently has local ignored evidence; shared storage and remote retention are pending. Do not delete baseline evidence to save disk until a replacement and restoration check exist.

## Git and releases

- Local commits preserve source history. Remote backup and reviewed integration are separate steps.
- Keep logical changes separate where possible. A clearly labeled checkpoint may preserve a pre-existing mixed working tree; do not present it as a release-ready feature commit. Later split review by UI, Runtime, Agent and Infra without rewriting other people's history.
- Do not commit `.env`, raw experiment directories, generated distributions, virtual environments or dependencies. Keep previous local builds in ignored `runs/ui-backups/`, candidate builds in `runs/ui-builds/` to avoid source scanners.
- A release records Git commit, clean/dirty state, UI artifact hash, runtime/agent image identities and task/evaluator versions. UI revision strings alone do not reproduce a binary. Follow the existing benchmark version axes; this adds presentation identity without replacing them.
- Before deployment retain previous artifacts and rollback commands. UI rollback does not roll back a payment/message. State migrations need a separate compatibility/rollback plan. Frozen experiments keep their original version.
- Verify local and remote separately. Do not force-push, rewrite shared commits or silently reset teammates' work. A local checkpoint request does not authorize publication.

## Document checks and maintenance

Run from the repository root:

```bash
python3 scripts/check_engineering_docs.py
python3 -m unittest discover -s scripts/tests -p 'test_engineering_docs.py'
python3 scripts/check_engineering_docs.py --require-tracked
git diff --check
```

The checker validates registered files, lifecycle/owner metadata, replacement references, local Markdown link targets and common credential-shaped values. `--require-tracked` requires entries in the Git index. It does not validate external websites, heading anchors, all legacy documents, product behavior or absence of every possible secret. Manual review remains required.

The root GitHub workflow is provided for these checks. It only runs after publication to GitHub; required status checks and reviewers still need actual repository configuration. A workflow nested under `n2a/.github/` is not a root N2A-Center workflow.

Update active docs with each behavior-changing PR. At milestone reviews, walk through the status ledger and open ADRs, verify links/evidence availability, and retire obsolete instructions with a successor link. Do not create an automated schedule or choose human owners merely by writing this rule.

## Local document archive and recovery

After committing, export a documentation archive with `git archive` from that exact commit. Include the root index/registry/instructions, `planning/`, `n2a/docs/`, `n2a/infra/content/`, design requirements and maintenance tools. Save under ignored `n2a/runs/documentation-audit-YYYYMMDD/`, accompanied by commit identity, archive SHA-256 and member hashes. Reopen the archive and compare every member before recording success.

Recover a past file without disturbing the checkout using `git show <commit>:<path>` into a separate file, then compare and restore only the intended content. Do not use `reset --hard` as a documentation recovery routine. A document archive excludes full source, raw runs, credentials and the adjacent legacy HTML project; Git and that project's own backup remain necessary. Local disk copies do not protect against loss of the entire machine.
