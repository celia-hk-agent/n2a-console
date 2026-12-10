# Unified engineering documentation site

Status: implemented presentation layer; reading structure reviewed 2026-11-11. Source contracts remain in their existing locations. This does not change Runtime, Agent, task or authorization behavior.

## Information architecture

`/infra.html?page=project` offers one short starting path: product purpose, design contract, then implementation/verification status. Navigation separates Start, Product/design, Engineering/interfaces, Scenarios/evaluation, Maintenance/verification, and History/proposals. Only the current group opens by default. Previous/next stays within that group rather than leading readers from a current contract into unrelated historical records.

`?page=luma` is the concise introduction to OS UI/UX for the Agent era: purpose, surface responsibilities, three core interactions, user control and implementation boundaries. It pairs six screenshots of the current V3 UI and a notification close-up with concise interaction explanations, plus a separately labeled target-architecture diagram. Screenshots share one read-only scenario and carry version/source provenance; they do not prove live execution. Images open at full size, narrow screens can scroll the galleries, and reviewed WebP assets are bundled from `planning/2026-11-11/reference/product-ui/`. It does not repeat the detailed contract or embed historical boards. `?page=design-history` retains both V9 boards, methodology and dated evolution records. The old interactive HTML prototype remains explicitly machine-local. Existing named page IDs remain valid; `inline-command` now points to its current canonical API contract, while the dated design narrative remains available through the history index and its `?doc=` link.

`?page=design-system` illustrates the active specification directly: system relationships, actual surface comparisons, swipe directions, domain reading, notification/Now anatomy, approval branches, input continuity, material coordinates, artwork identity, state coverage and evidence layers. Its twelve headings and anchors remain stable. Visual explanations precede complete rules in native details disclosures. Chinese is the default; English retains matching structure and explicitly labels the Chinese UI screenshots. Accessible HTML/CSS diagrams reflow on narrow screens; screenshots open at full size. `infra/designGuide.css` is scoped to these specification visuals. Existing product captures are reused; exact new crops under `planning/2026-11-11/reference/design-guide/` record source, coordinates and hashes. Diagrams distinguish implementation, fixed scenarios and target architecture without changing phone behavior. Print exposes full rules; search uses rendered plain text rather than HTML markup in snippets.

Search covers all included bodies, orders active registered documents before references/proposals/history, and displays the registry lifecycle on each result. Unregistered content stays a reference rather than being claimed current. Historical records are retained, not deleted to reduce clutter.

## One body, multiple entry points

`infra/res/strings.ts` owns navigation labels and source paths. `infra/documents.ts` imports Markdown at build time from explicit documentation roots: Infra content, platform/API/engineering docs, benchmark docs, planning and selected root guides. It excludes runs, credentials and ignored pending/archive folders. Do not widen these roots to arbitrary repository files or runtime paths.

Named navigation pages point at canonical sources. Other included Markdown documents use `?doc=<repository-relative-path>`. Only the built document map can resolve that parameter; it never becomes a server filesystem read. Unknown paths return the center with a message. Registry metadata supplies lifecycle labels; absent metadata is labeled reference, not accepted or verified.

`documentLinks.ts` resolves relative links from the source Markdown location to named pages, secondary documents or bundled image assets. Original public Infra diagrams retain their public paths. Unsupported source/code links retain their label and a path tooltip instead of creating broken requests. Source downloads preserve the displayed language's Markdown and its relative links. Heading anchors use the existing site's heading rules, which are not a full GitHub slug implementation.

The Luma JPEGs are imported from existing versioned planning assets with `?url`; no duplicate image source is maintained. Search covers the included document bodies. This is a build snapshot; editing Markdown requires a rebuild/HMR, not an independent browser CMS edit.

## Chinese default and original-language access

The reader defaults to `zh-CN`; `?lang=en` explicitly selects the original source. The compact language control appears on translated pages and the API reader. It preserves the page, selected API and section. Harbor's source is mostly Chinese and is labeled “原文”, not English. Navigation labels remain Chinese in both views; this is document-language selection, not a fully English website.

`infra/documentLocales.json` maps canonical paths to reviewed `.zh-CN.md` companions: design, UI variants, launcher, inline commands, maintenance, operations, change template, decisions index and action-request ADR, Luma day scenario, product RFC, Harbor and this site contract. English originals and existing routes are preserved. Registered metadata belongs to the canonical source; translation paths normalize back to it. Relative links keep their original destinations and inherit language inside the reader. App, asset and external links do not receive language parameters. Search returns one result per document using the selected-language body. Deeper unregistered platform/API documents still fall back to their source language; this is not a claim of a full repository translation.

Translations preserve section order and heading levels. The reader uses canonical heading text to generate IDs, so existing section URLs survive language switching; the visible headings and contents list use the chosen language. Changes to either version require paired review and fresh source/translation SHA-256 values in the manifest. Hashes detect drift, not semantic equivalence; never refresh them without checking the meaning, implementation status and limitations.

API localization is confined to `infra/apiLocale.ts` and reviewed presentation dictionaries. All 329 method descriptions have Chinese text; exact-source field annotations are localized only in the display copy. Method identifiers, executable `parameters`, examples, write flags, service definitions and Studio debugger remain unchanged. `api-descriptions.provenance.json` retains the audited English source for drift detection. If a method description changes or a method is added, review its translation and provenance together. The static catalog and generated English `phone-tools.md` were synchronized with the existing `agent.interaction.respond` registration; this documents an existing capability, not a new runtime operation.

## Build and deployment

Normal `npm run build:n2a` includes the document site. For a documentation-only change, use `npm run build:docs`; `vite.infra.config.ts` writes only `infra.html` and hashed assets under ignored `runs/ui-builds/docs-site/`. Existing `/infra/` API catalogs, diagrams and task downloads remain in the full deployment.

Before updating the local site, preserve its old `infra.html` and exact referenced assets under `runs/ui-backups/`. Copy new hashed assets first, verify them, and atomically replace only `dist-n2a/infra.html`. Preserve old hashed assets for open tabs. Do not replace Studio/mobile HTML or restart the Python server, containers or experiments. A documentation build is not a full frontend release. For a fresh deployment, use the full build so stable public assets are present.

If the API catalog is intentionally regenerated, back up and atomically publish `dist-n2a/infra/phone-api-catalog.json` separately. The documentation-only build does not copy public assets. Restore both the saved reader HTML and catalog when rolling back this change.

Rollback restores the saved `infra.html`; old assets must still exist. Record before/after file hashes, candidate build log, HTTP checks and actual browser verification. Large raw Markdown currently contributes to one bundle; the Vite size warning is a known optimization limit, not suppressed or confused with a build failure.

## Verification

`tests/infraDocuments.test.ts` checks original route coverage, canonical registered body inclusion, source-link resolution, bundled boards and rejection of unsupported/escaping paths. `tests/infraLocales.test.ts` checks language routing, translation hashes/structure, catalog coverage and preservation of executable schemas. Run both with `npx vitest run tests/infraDocuments.test.ts tests/infraLocales.test.ts`. Also run the root documentation checker, appropriate TypeScript validation and the docs build.

Browser acceptance covers original routes, the short center/product path, history image load and labels, within-group paging, status, ranked full-text search and cross-document navigation; the existing API reference must still load. Network/file checks cannot substitute for these interactions. Record missing evidence explicitly.

Language acceptance additionally covers default Chinese on all registered pairs, switching both ways, stable section IDs, translated source downloads, internal-link language inheritance, no duplicate search results, Chinese API/field explanations and unchanged exact schema/examples. These checks do not certify Agent behavior or phone UI acceptance.
