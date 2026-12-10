# UI variants: original, Celia v1, Celia v2 and Xiaoyi V3

Status reviewed 2026-11-15. The current ordinary choices are `original` and `xiaoyi-v3` (revision `2026.11.15.1`). Original is the compatibility default; reference review defaults to Xiaoyi. Celia V1/V2 retain archived source and builds; current-runtime URL parameters fall back to original. UI selection changes the renderer in the same MobileGym iframe, not the service, task, event sequence or Agent session.

Xiaoyi covers desktop entry, shared lock/notification view, resident overview, detail, settings and conversation. The overview is left of desktop: swipe right to enter, left to return; desktop left swipe advances App pages. The Work tile keeps conclusions/progress and opens its proposal in detail. Revision `2026.11.11.6` replaces full draft text in compact suggestions with short action requests and permits intent-level review for eligible simple messages. Execution APIs, run permissions, version checks and receipts remain authoritative. See the [current design contract](../../design-system/MASTER.md) and [desktop contract](launcher-widgets.md).

The [delivery ledger](../../../planning/STATUS.md) identifies current evidence; dated manifests identify only their own revisions. The 2026-11-07 manifest below is historical, not the latest deployment. Browser replay, synthetic transport, real-model and device results are distinct. Full live-model/product/device acceptance remains open. The source/import boundary is in [SOURCES](../../phone/ui/xiaoyi-v3/reference/SOURCES.md).

## Current action-request contract (2026.11.11.6)

Compact recommendations show **what the user is allowing**, not the entire outgoing message: “回复可以到家” or “回复资料已收到”. The matter/source visibly identifies the actual recipient and context; the smaller request names the action. Source-row direct approval additionally requires the notification channel and recipient to match the executable action (WeChat `wxid`, Feishu `chatId`, email source message ID). A mismatched source opens detail to verify the target; an accessibility-only recipient label is insufficient. Opening the row reveals the existing complete, directly editable draft, exact recipient, options where applicable, Allow/Cancel, warnings and receipts. Notification/lock groups, folded Now, conversation suggestions, overview source details and request-linked in-place feedback follow the same disclosure rule. The Work tile continues to open its existing detail rather than adding a second approval form.

`actionRequest` is optional, single-line proposal metadata with a storage limit of 80 characters, stored and revised with the proposal version. It does not change execution parameters, authorize itself, or prove a completed action. Authors should normally use 12–18 Chinese characters and target no more than 20 full-width characters. Preserve consequential conditions, amounts and commitments. Do not copy the opening of a long draft, cut off the rest, and call it an action request.

| Case | Compact behavior |
| --- | --- |
| One WeChat/email/Feishu message, known recipient, valid short request, review permitted | Show request + small Allow; the full body may be long and remains available in detail |
| Missing/invalid/over-budget request, unknown target, multiple actions, any options, `needsReview`, non-message action or insufficient context | Open detail first; no direct approval from abbreviated text |
| Locally edited message body | Invalidate the old model request; show “发送修改后的回复” and open the user-modified draft for review; its expanded Allow submits directly, without another confirmation |
| Multiple actions or any selected alternative | Show “查看操作方案”; do not reuse the proposal-level request for a different scope; local edits take precedence with “发送修改后的回复” |
| Ordinary information without an executable proposal | Show the notification; add no approval request |
| Folded Now | One header Allow all; rows open detail and do not repeat Allow |

Ordinary notification requests have approximately 239 design px at 11 px type; chat has approximately 259 px at 12 px type. Both fit about 21 full-width Chinese characters; the 20-character target leaves limited margin. Large text at 15 px fits about 15–16 in the notification row: wrap to two lines, without shrinking the font or target. Mixed scripts and actual font metrics require measured fit; ordinary rows can wrap naturally for unusual glyphs or a narrow viewport. Truncation or a hidden request disqualifies direct approval, including Allow all.

Allow all freezes the complete visible pending scope, IDs, versions, requests, selected options, exact edits and action fingerprints. Eligibility is shared with individual compact approval; it must not keep the old long-body gate while the visible row promises approval by intent. Before each existing sequential `agent.proposals.decide` call, recheck scope, permission and captured intent. A changed request/version/body, new arrival, failed action, unknown outcome or lost access stops the sequence; preserve receipts and unsent drafts. No atomic batch, rollback, broader authority or automatic replay is implied. [ADR 0007](../engineering/decisions/0007-action-request-approvals.md) supersedes only the exact-visible-body prerequisite in [ADR 0006](../engineering/decisions/0006-visible-batch-approval.md), retaining its version and failure guarantees.

Original and archived Celia renderers retain compatibility behavior. Old proposals without metadata remain readable through detail; missing metadata must not be fabricated from model prose. Deterministic references exercise the common renderer, not a real model's ability to write accurate requests. The public Japan replay has no pending proposal stage; it verifies layout only. Synthetic approval cases, real-model runs and device checks need separate evidence.

## Historical renderer behavior and integration records

The following version sections retain implementation history and compatibility context. Current Xiaoyi requirements are defined above and in MASTER; a dated paragraph does not override a later revision. Historical Infra notes are not current runtime readiness; [Harbor integration](harbor-hermes.md) owns that contract.

## Celia v2 continuous surfaces

SystemShell's optional `notificationCenter` and `lockScreen` slots preserve the default OS when absent. V2 uses the existing authoritative notification/proposal projection: actionable source groups appear once under a collapsed Now; ordinary notifications group by App and order by latest time, with older items expandable. Archived V2 preserves its passive browsing behavior. Current Xiaoyi Studio preview follows new incoming notifications under the foreground policy below. Explicit operator navigation remains available. Swipe right opens the overview in the simulated lock/notification context; this is not a real-device authentication policy.

One continuous surface presents source, exact editable message body, recommendation and compact Allow. Touch hit areas remain larger than their visual capsules. Complex options remain explicit; edits only change message bodies and preserve expectedVersion. No automatic approval is added. Chat keeps pending decisions above history and preserves the reader's position unless following the latest messages.

Overview uses optional source-linked briefings, real calendar data, exact trip/refund projections and execution receipts. It never converts the first line of a report into a fact; complete reports are available in activity details. Absent briefings are not fabricated. Density, hidden amounts and six domain visibility choices live in settings, persisted as presentation preferences only. No financial holdings/curves are invented. Voice entry remains unconnected and is not shown as a working microphone.

The Luma reference adds thirteen stages from `luma-day-task`; meeting and Japan fixtures remain available. Deterministic replay has disabled actions; live Studio runs use the same v2 renderer with runtime-backed controls. This is an implementation candidate, not a claim of native Liquid Glass or complete model acceptance.

## Ownership and extension points

| Module | Owns | Must not own |
| --- | --- | --- |
| `phone/ui/registry.json` | IDs, presentation revision, protocol number | Remote code URLs, model instructions |
| `phone/ui/<id>/` | Components, public-state projections, scoped styles and resources | Authoritative orders, permission decisions, simulated success |
| `phone/mobile/bridge.ts` | Same-origin/channel checked transport and safe switching | Agent reasoning, task scripts |
| `n2a_service/runtime.py` | Versioned proposals, execution, receipts, audit and atomic body-edit approval | UI density and appearance |
| `integrations/n2a_hermes/prompt.py` | Shared result-reporting discipline | Task-specific expected answers or grading evidence |
| `studio/main.tsx` | Operator controls and presentation mode | An independent phone state |

A new UI requires its registry entry and explicit renderer wiring; the registry is not a dynamic plugin loader. Add a directory instead of forking the OS, App stores or runtime. Shared changes require compatibility tests. The current implementation ships the registered renderers in one frontend build; independent deployment of UI artifacts is future work.

## Selection and reproduction

`?ui=celia-v1` is scoped to the browser tab. `?view=present` hides developer-only panels while keeping the same mounted phone and execution. Launch records `job.ui = {id, revision, protocol}`. Switching presentation does not rewrite that record. These identifiers do not archive a frontend binary; precise visual reproducibility still requires an artifact hash plus an archived build. The previous local build is retained under `runs/ui-backups/`.

The child frame declines switching if it has an outstanding call, unsubmitted input/body edits, or a message without a delivery receipt. Exact server input identity can reconcile an uncertain delivery. Equal text alone cannot. Body drafts and selected alternatives are shared across notification, overview and conversation surfaces. Version changes retain the previous draft separately. The v1 overview has a recovery panel for orphaned drafts. V2 preserves older-version drafts within their proposal card; a global recovery entry for proposals no longer visible is still pending. V1 preferences last for the iframe lifetime; v2 presentation preferences use its versioned local store and may be cleared by a fresh experiment reset. Reading positions are volatile and scoped by run.

V3 uses the same notification/lock renderer. Its lock-style screen is a simulator presentation of an unlocked system-content interface; it does not authenticate a user, model an Android ROM lock policy, or protect an underlying real device. Cross-panel detail state is cleared when changing the selected detail, and bulk cancellation must remain available for pending proposals even when approval is blocked by `needsReview` or a selectable option. Hidden-amount settings affect presentation only.

Historical 2026-11-07 browser review recorded the then-current notification layout and selected navigation/preferences states. Those numeric CSS values are superseded. The current V3 final cascade uses a 23 design-px notification radius and a visible Allow pill with `3px 9px` padding; shared foundation tokens and older overridden declarations do not define the effective V3 geometry. The [design contract](../../design-system/MASTER.md) distinguishes design-canvas, simulator and outer-preview scaling. Historical checks do not establish full accessibility, device or all-error-state acceptance.

## Atomic edit and approve

New runtime snapshots advertise `uiCapabilities.messageBodyEdits: 1`. Missing capability means the UI must not promise inline editing. The parent bridge also rejects edited approval against an older runtime.

The existing operator-only `agent.proposals.decide` accepts an optional `messageEdits` object on `approve`:

```json
{
  "id": "proposal-id",
  "expectedVersion": 3,
  "decision": "approve",
  "messageEdits": {"0": "The exact revised message body"}
}
```

Keys are canonical zero-based action indices. The existing service permits `wechat.messages.send.content` and `email.messages.reply.body`; the `luma-world-task` service also permits `feishu.messages.send.content`, for its simulated Feishu action only. Recipient/chat ID, method, order and payment parameters remain fixed. The service validates the current version, actionability, selected option and body limits, retains the prior proposal in history, and executes the revised actions within the decision transaction. Identical retries return the same decision; different decisions or edits are rejected. A failed partial execution is not automatically retried. The model receives the resulting decision/action evidence and must not restore its earlier wording or send again.

Complex changes still use the existing contextual message path and require the agent to update/revoke its proposal. UI edition does not broaden authorization.

## Truthful travel projection

Celia v1 projects explicit order, segment, stay and refund fields. It does not render future supplier timings, hidden waiver policy, inventory or evaluator inputs. Cancelled unpaid historical hotel orders are excluded from the current itinerary. A refund is labeled received only when channel state and the exact linked successful payment receipt agree on refund, order, original payment and amount. Platform synchronization is shown separately. This is a presentation projection, not a replacement ledger or a new security boundary for operator snapshots.

## Agent reporting and failure handling

The shared agent prompt asks for a concise conclusion, relevant basis, remaining work and next follow-up. Exact draft content belongs in actions rather than being duplicated in recommendation text. Scheduled follow-ups are actual runtime records; merely saying “I will follow up” does not schedule work. Approval-mode and direct-mode authorization remain distinct.

A live run exposed an unrelated lifecycle defect: a redundant Docker `rm` after the native Hermes relay could time out and overwrite a committed result. The relay already unlinks the private request before connecting. The host-side redundant cleanup is removed; result correlation and no-replay checks remain. A relay failure still fails the turn and is not retried. This change affects the persistent Hermes adapter, not other agents.

## Validation boundaries

Unit and integration tests cover editing, idempotency, version checks, unknown UIs, metadata, projection, delivery reconciliation and runtime failure propagation. The Japan deterministic reference replay exercises real simulated business APIs and evaluators; it is not a live model pass. Model-run evidence and limitations are recorded separately in the Chinese implementation record. No real airline booking, payment, messaging account or device integration is involved.

## Local UI-only development

Keep Studio running on `127.0.0.1:9360`, then run `npm run dev:studio` and open `http://127.0.0.1:9361/studio.html?ui=celia-v1`. Vite serves UI modules with HMR and proxies the existing authenticated Studio API and stable App/public assets. The development server binds to loopback and has a strict separate port; it does not rebuild the service, modify task packages or require another Docker model runtime. A current `dist-n2a` build is required for the proxied static assets. Use a separate checkout/worktree when several developers modify source concurrently; renderer isolation alone is not source-control isolation. HMR of component code may reset local draft state; finish or preserve drafts before hot-reloading edits. Normal runtime UI switching uses the draft guard described above.

## Read-only UI review

`/studio.html?review=reference&ui=celia-v1` compares the two task fixtures across both renderers without launching a model or changing any live run. Generate snapshots with `python scripts/dev/build_ui_replays.py`; the script drives the real runtime with deterministic reference actions and stores public projections under `public/ui-replays/`. The view prominently identifies deterministic provenance. Every frame is read-only; approval buttons remain disabled. It is for reproducible visual review, not evidence of model performance. The meeting sequence includes a proposal revision and exact edited-message execution; the Japan sequence includes supplier waits, booked stays, follow-ups and receipt-backed refunds.

A second observed cleanup defect had the same cause in `harbor.utils.private_exec`: its inline Python wrapper already deletes private settings before spawning a subprocess. Successful execution now returns without a redundant Docker cleanup command. On failure, cleanup is attempted and an unconfirmed cleanup is logged without replacing the original execution error. Credentials are still absent from command arguments; this does not change recipients, permissions or credential persistence.

The Vite proxy translates only the exact local UI origin `http://127.0.0.1:9361` to the backend origin. Other origins remain unchanged and must pass the existing backend rejection path. Reference stage switching retains one mounted phone. Fixture generation verifies delivered event indices, proposal revisions, and successful edited-action receipts rather than assuming that `scenario.next` advanced past a delay.

That revision of the overview excluded preparation reports whose referenced proposals have all been resolved, and shows the latest effective result instead of contradictory historical summaries. Internal decision-feedback turns use a readable checking status. Real model validation must report turn failures separately from a task's numeric reward: the meeting evaluator checks the email reply, not every turn in the scenario.

## Historical V3 and `luma-world-task` introduction (2026-11-07)

V3 keeps the current renderer allowlist and shared execution bridge. Its CSS source file hashes are recorded separately from the generated scoped composite; this records content identity but does not establish redistribution rights. The 390 px source canvas is scaled into the existing 360 px phone viewport, so small-text legibility requires explicit browser review.

The lock-style V3 surface is an unlocked simulated system-content view. It does not add device authentication or ROM/SystemUI lock-screen policy and is not a security boundary. The 2026-11-07 candidate also contained fixes for stale cross-panel detail state, bulk-cancel eligibility with `needsReview`/options, and hidden-amount settings. Targeted browser states have been reviewed; full product/accessibility acceptance remains open.

The new task ID is separate from `luma-day-task`. It includes 15 events and fixture snapshots for news, portfolio, delivery and build data. The Agent reads snapshots through `context.observations.list`; the values have version/time/expiry and `fixture` provenance. The run receives 50 selected authored stories in five lists. The source `news-corpus.json` containing 1,208 records is authoring-side only, not frozen runtime input or Agent context. Feishu has task-local simulated chats and one version-checked, approval-gated send action. It is not a connector.

The existing `messageEdits` approval can edit a supported Feishu send body in the same expected-version approval transaction. A validated proposal update can retain the source notification when it occurs in the turn for that incoming message and every default/option action matches its App method and exact recipient; later `user.message` revisions retain an existing association. This preserves context only and does not change authority. The capability does not enable editing chat IDs, recipients, schedules or portfolio data. No live news, trading, Feishu, CI, scanning or external computer is connected. Runtime has 84 reported regression cases plus one complete actor run, with two additional source-association tests and three evaluator tests; the frontend has 31 reported tests and final TypeScript passed. Two model attempts did not pass: one was stopped because simulated auto-approve could precede the user revision, the other was not accepted after a provider rate limit at event 14. The earlier scripted-target mismatch was fixed afterward; no post-fix real-model run has passed. The V3 build is available on local 9360; exact artifact and deployment identity is in the [verification manifest](../../../planning/2026-11-07/evidence/verification.json), published as `/infra/evidence/xiaoyi-v3/verification.json`. These results do not establish full product acceptance or device/real-model success. See the [observation API](observations.md), [task guide](../../task_packages/luma-world-task/README.md), and [ADR 0004](../engineering/decisions/0004-fixture-observations-and-xiaoyi-v3.md). Deterministic, browser, deployment and real-model evidence remain separately scoped.

Celia gives `ctrip.waivers.request` a localized, public-order preview: the hotel and the scope of submitting a waiver request. It does not imply approval, cancellation or payment. Other action previews retain the existing exact parameter presentation; extending the catalog requires reviewing the actual method's effect, not guessing from its name.

The runtime idle fast path now covers test approval/rejection policies when no actionable proposal exists. New decisions, deadlines and event delivery still enter the original transaction. This avoids repeatedly encoding growing evidence during an idle test run without changing approval permissions, review requirements or evaluation. Frozen runs keep their original service code.

### V3 software identity artwork (2026-11-07)

Revision `2026.11.07.2` replaces letter/character application placeholders with 22 locally bundled official software/source assets, also used by news-source rows and the Xiaoyi composer/avatar. The [asset register](../../phone/ui/xiaoyi-v3/assets/app-icons/README.md) records provenance and rights; `sources.json` records original/output hashes. Functional controls and generic Email/Calendar remain system symbols. No Runtime, task, proposal, authority or connector changes are made. The earlier verification manifest documents revision `.1`; the icon-only change has separate build/browser evidence in the status ledger.

### V3 notification reading layout (2026-11-07)

Revision `2026.11.07.3` shares `NotificationContent` across notification covers and Xiaoyi conversation suggestions: an official App icon, source/sender title with a trailing relative time, a separate two-line body, then a compact proposal aligned to the content column. Relative time derives from the simulated snapshot clock. Full timestamps remain available on the time element. App identity and stack counts remain accessible without adding a redundant visible App-name row. Same-App grouping/order are unchanged. Large text uses the actual `.luma-phone.large-text` root and wraps content instead of fixing card heights.

The conversation source header and its suggestion disclosure share one expansion controller. Expanded content shows the editable draft once; Allow/Cancel, source-App navigation and Collapse retain existing transport and permissions. Notification read/open behavior and read-only replay restrictions are unchanged. This is a presentation/disclosure change, not a model or device validation. Evidence and previous-build identity are linked in the [status ledger](../../../planning/STATUS.md).

Revision `2026.11.07.4` restores the owner-selected full-width collapsed suggestion row in notification and conversation cards: small sparkle mark on the left, concise text, blue Allow at the right. Expanded drafts keep their previous inset; title/body/time layout and approval semantics are unchanged.

### Xiaoyi V3 revision 2026.11.07.5

The lock/notification and overview dock now uses an [in-place command](inline-command.md) instead of opening the conversation. Drafts, unknown delivery and active work retain exact input/turn identity; the full conversation shares history. New runs advertise `interactionContext=1`; archived reference pages support typing-only visual review, not execution. The system IME/permission hosts move outside the locked App inert subtree. No old renderer or archived experiment is replaced. Browser speech recognition is feature-detected; real STT/model/device acceptance is pending.

### Xiaoyi V3 revision 2026.11.08.1

Editing now preserves the original glass capsule: same icon/material/radius, keyboard lifts it in place, and text replaces the label. Send replaces the mic when there is a draft; there is no secondary input panel or redundant title. The normal Luma illustration directly continues the unique Atlas matter; an invented alternative meeting has been removed. Clarification remains a separately grounded edge fixture. See the [current design record](../../../planning/2026-11-08/原地输入胶囊与按需澄清.md). Existing Runtime/approval authority is unchanged.

### Xiaoyi V3 revision 2026.11.10.1

Approval previews derive from executable action parameters and the current per-version draft/option. They no longer use `proposal.summary` as an authorization description: older fixtures can contain an incoming-message headline there. Now and inline feedback show recipient/channel plus exact short draft; notifications and conversation use the same outgoing content. Time-only calendar changes show before/after ranges. An unsupported or incomplete compact description, long draft, multiple actions or unresolved option opens details instead of directly approving. Unknown/invalid options and empty action sets cannot be approved through the compact control. Informational rows have no approval button.

The renderer does not rewrite model proposals, task packages, historical snapshots or Runtime permissions. Exact versions, current body edits and option IDs still go through the existing decision API. Read-only replay still cannot execute; its Review disclosure remains usable. Full action details and expanded bulk approval retain the original contract. Tests must distinguish action comprehension/parameter binding from mere successful rendering.

This revision also reduces the shared single-line capsule to 50 design px (from 66–68), with a 36 px visible mic/send circle inside the existing 48 px control. Now rows drop excess vertical padding; notification/conversation rows share the compact spacing. Reference review accepts a zero-based `stage` parameter when valid for the selected task. See the [review and evidence](../../../planning/2026-11-10/此刻审批语义审查与修订.md).

### Xiaoyi V3 revision 2026.11.10.2

The collapsed recommendation strip is now 32 design px rather than 48, and source notifications no longer have the leftover 60 px minimum. The same rules apply to notifications, grouped originals and chat recommendations; full drafts wrap and large-text targets return to 48 px. This explicitly trades the compact strip's 44 px native target recommendation for denser presentation (minimum target remains above 24 CSS px at the renderer's scale). No expanded form, input, action semantics, permissions or Runtime behavior changed. The earlier revision and its evidence remain preserved.

### Xiaoyi V3 revision 2026.11.10.3

Density now follows the shared components rather than selected parent cards: overview work suggestions, notification details, Now and in-place decision feedback share the same compact controls as notifications and chat. Informational notifications no longer retain the stale 70 px source minimum. The exact outgoing draft wraps in every `ApprovalLine` location. Large text restores 48 px controls and now also correctly enlarges the chat composer. Normal input remains 50 px; expanded decisions remain intrinsic. This presentation-only revision retains all existing approval semantics, task data and Runtime contracts.

### Xiaoyi V3 revision 2026.11.10.4

Now and in-place decision feedback use larger action/recipient titles with leading App icons and smaller exact drafts. The icon and optional `displayTitle` are derived from executable action parameters; the original complete `title` remains available to assistive technology and approval labels. Separate Now decisions have an 8 px gap. The normal 13/11 px title/draft hierarchy becomes 17/15 in large text. No action body, permission, receipt or API behavior changed.

### Xiaoyi V3 revision 2026.11.10.5

Folded Now uses source-backed matter titles with separately labeled exact drafts, and a single header Allow all replaces the count and per-row approval controls. `NowRow` is separate from `DecisionRow`: command feedback and other single-action locations retain their own controls. Expanding Now exposes existing individual editing and decisions.

The client captures ID/version/option/body-edit/action identity before sequential existing decision calls. Hidden or non-compact-reviewable scope first expands with no write. Every subsequent request rechecks scope and permissions; a returned failed status, unknown outcome or changed intent stops the sequence. No new batch endpoint, transaction guarantee, execution permission, automatic replay or rollback is introduced. See [ADR 0006](../engineering/decisions/0006-visible-batch-approval.md) and the [implementation and evidence](../../../planning/2026-11-10/此刻事务与批量确认.md).

### Xiaoyi V3 revision 2026.11.10.6

Lock and notification surfaces restore a prominent date/time header from `PhoneState.time`, including when notifications, pending proposals and progress are absent. The shared `Heading` keeps overview compact. The clock scrolls with notifications and reduces from 88 to 52 design px when the existing keyboard resizes the surface; it is not removed. Only a truly quiet feed shows the empty-state line. Existing Now/batch decisions, source cards, drafts, permissions and Runtime are unchanged. See the [change and browser evidence](../../../planning/2026-11-10/锁屏时钟与空状态修复.md).

### Xiaoyi V3 revision 2026.11.10.7

Expanded approvals remove source-App footer links, bottom collapse rows and embedded `AgentCommandInput`. The existing action heading/option legend toggles disclosure; Now uses its header. Direct editing, option IDs, exact expected versions, Allow/Cancel, recovery and receipts remain. Keyboard accessory controls prevent pointerdown dismissal from moving the clicked target.

Now prefers a valid proposal-linked briefing title. Mail fallback uses only its subject; legacy source excerpts are bounded to 24 CJK-containing or 56 other code points, with explicit ellipsis. Action bodies are never truncated by this rule. The meeting reference generator publishes authored compact titles through the existing briefing API before the mock turn finishes, including updated 4 p.m. titles. It remains a deterministic demonstration, not live-model summarization evidence. Historical replay/builds remain in Git/local backups. See the [change record](../../../planning/2026-11-10/展开精简与短事务标题.md).

### Xiaoyi V3 revision 2026.11.11.1

A presentation-only fix restores 12 design px bottom padding for expanded notification/chat/source-group approvals. An overbroad compact-spacing rule had overridden the earlier padding, leaving decision buttons only one border pixel from the card edge after the footer was removed. The expanded state now owns its full inset rule. Collapsed rows, action sizes, drafts and execution remain unchanged. Twelve reference page/interaction checks cover notifications, lock, Now, chat/large text, overview and shared details; no live-model/device claim. Evidence is linked from the [status ledger](../../../planning/STATUS.md).

### Xiaoyi V3 revision 2026.11.11.2

The shared OS launcher now uses a package-keyed local artwork registry: authentic third-party publisher logos and the owner's requested current Apple/Huawei system visual skin. Desktop, dock, search, folders, drag previews, splash and recent-task icons share one rounded mask, without an added square frame. Folder previews no longer treat arbitrary manifest icons as React constructors. Verified artwork takes precedence over theme-pack icon substitutions; the shell theme and fallback path remain available. The test-only Answer Sheet retains its own symbol.

This is an OS-level presentation change, visible in newly built historical renderer variants too; their archived builds remain preserved. App IDs, task inputs, execution authority, approval semantics and Xiaoyi notification layout are unchanged. Source identities, provenance, the Settings mirror caveat and the distinction between a visual skin and an implemented Apple/Huawei App are documented in the [asset register](../../os/assets/app-icons/README.md). Exact artwork OS builds are not asserted from App Store release numbers. Verification and rollback are recorded in the [status ledger](../../../planning/STATUS.md).

## 2026.11.11.3: home widgets, Harmony identity and archived Celia choices

Celia v1/v2 entries now have `selectable:false`. Resolution and launch metadata still use the complete local allowlist. Studio and reference selectors show Original/Xiaoyi; an explicitly selected archived version remains accurately labeled as a hidden disabled current option. Reference review defaults to Xiaoyi; the compatibility fallback for unknown values remains Original. Shared Celia modules, source history and frozen builds are preserved.

Xiaoyi home mounts the shared command capsule through `SystemShell.launcherFooter`, below its four hotseat apps. `?review=reference&surface=home&ui=xiaoyi-v3` opens that surface for review; reference remains read-only. [Launcher contract](launcher-widgets.md) owns the data, legacy layout, keyboard, provenance and validation boundaries. System app identities now use Huawei assets/reference crops; this shared OS change also affects newly built historical renderers. Archived old distributions remain intact. No task, authority, Agent policy or service protocol is changed.

## 2026.11.11.4: resident overview and capsule containment

The Xiaoyi overview remains mounted off-screen with `inert` and suspended composer/detail controls, retaining its content and reading position within the run. Revision `.4` used desktop-left entry/right return; this historical direction is superseded by `.5` after the owner correction. Lock/notification direction was preserved. `SystemShell.launcherShifted` synchronizes the desktop page transition. Original/Celia renderers retain their existing behavior. The desktop capsule no longer uses nested CSS zoom; width and padding are resolved in one coordinate space. See [launcher contract](launcher-widgets.md). No service protocol, task, Agent or approval changes.

### V3 overview disclosure and corrected navigation (2026.11.11.5)

The resident page now enters from the left on a rightward swipe and returns on a leftward swipe. Native launcher leftward paging is restored. Work's overview tile no longer embeds its outgoing draft and Allow row; the existing Work detail exposes the same selected proposal using the shared approval component. No new proposal, classifier, permission or execution transport is introduced. See the [current review](../../../planning/2026-11-11/设计文档审查与负一屏修订.md).


### Xiaoyi V3 revision 2026.11.11.7

Fix duplicate Luma and system navigation indicators beneath conversation/overview. `SystemShell.hideGestureIndicator` suppresses only the system indicator ink, preserving its existing gesture target and handlers; it is enabled while the phone-root Xiaoyi indicator is present. Shared `Surface` no longer draws an indicator. The phone-root sibling above SystemShell draws one passive bar for Xiaoyi pages and keyboard states, outside resized content and lock/keyboard stacking contexts. Ordinary desktop/App states restore the system indicator. Historical renderers retain their default behavior. Approval, input content, authority and task data are unchanged.


## Local main synchronization (2026-11-12)

The current local revision is `2026.11.15.1`. Only `original` and `xiaoyi-v3` activate in this runtime; historical Celia/unknown parameters resolve to original, while archived source and builds remain preserved. Optional surfaces, CSS and OS artwork load through one shared lazy host. Loading never owns business state, and a failed/blocked load restores original without replacing the run or replaying actions.

The bridge guards changes during drafts, composition, scripted typing, pending requests and unknown delivery. The optional controller rechecks the live guard before committing the downloaded module. Current briefings/observations are partitioned using the Runtime clock, validity and stale flags; expired sources remain labeled in history. Reduced-motion preferences apply to active resident surfaces too. Production builds contain a static sdcard manifest, without adding filesystem authority.

New Feishu state lives in `phoneApps.feishu`; old package seeds are converted only when creating a new run. Unified calendar queries, official DeepSeek selection, native event rollback and real-phone controls remain available. See [ADR 0009](../engineering/decisions/0009-optional-ui-native-state.md) and the [local integration record](../../../planning/2026-11-12/同步主线UI与保留本地功能.md). Earlier renderer sections describe their dated builds, not active selector support.

### Source-linked information in notifications and Now (2026-11-12)

Notifications with exact source-linked Agent briefings open processing details, including conclusion, basis, next step and original sources; a plain source without a briefing/proposal keeps its original navigation. Pending proposals retain their existing full, editable review. Informational briefings never create an approval control. Relation matching uses notification IDs, email source-message IDs or observation IDs, not App name or similar text.

Now includes current, unexpired briefings in addition to pending actions. One subject is shown per briefing key; an exact proposal reference or the same primary source shares the pending-action row, while secondary cross-references do not suppress independent subjects. Pending actions come first; folded view previews up to three combined rows, then exposes the remaining count. Expanded view retains all current rows. Allow actions applies only to the existing versioned pending-proposal scope; informational subjects never enter that batch. Historical information stays readable in detail with its historical label.

Unknown WeChat identities receive deterministic bundled photos, allocated distinctly within the available photo pool for the run's contacts. Explicit avatar URLs and known original identities remain authoritative; chats, contact lists and Moments use the same identity projection. This is presentation only, without mutating server contacts. The bundled pool is finite: beyond its size photos can repeat.

## Preview follows newly arriving notifications (2026-11-13)

The Studio phone preview follows a new incoming notification into the notification center in both Original and Xiaoyi. Xiaoyi no longer bypasses the shared foreground policy merely because its optional renderer is active. Continuous Xiaoyi playback can leave a passive overview; an explicit manual step follows as before. Clear stale detail navigation and show the newest content once, rather than refocusing on each poll. First load, replay, silent updates and ordinary Agent replies do not trigger a switch. A current user-message turn, scripted input, active keyboard or current-run input/body draft protects continuous editing; explicit steps retain their existing foreground behavior. Opening the center neither submits a draft nor changes approval state.

## Concrete progress step titles (2026-11-13)

Studio still groups adjacent public operations by coarse purpose, while each visible heading combines a short action prefix with actual request/result subject metadata. Priority goes to Agent-authored short action requests, proposal/briefing titles, exact mail subjects or named recipients; missing subjects can use only the triggering notification linked to that same turn/event. Never borrow the newest unrelated notification or choose the first object from an ambiguous bulk list. Proposal reads remain reviews even when the response contains a complete proposal.

Visible titles are bounded to 20 Unicode code points including separators, counts and ellipsis. Multiple named objects retain their count when shortened. Raw message bodies, addresses and opaque internal IDs do not supply headline text; full tool disclosure remains intact. No additional model/API call or new reporting tool is introduced. If concrete data is absent, retain the neutral generic label. Stable step IDs, live pending state, actual failures and approval-versus-execution semantics remain authoritative.

## Current progress outcomes and retained correction history (2026-11-13)

Studio reconciles a failed attempt only with a later proven result for the same object inside the same Agent turn. Supported cases are identical known reads and keyed `agent.briefings.upsert` / `agent.followups.schedule`. Briefing results need the matching key and a real version; follow-up results need the matching key, scheduled/delivered status and the actual requested due time. A later unrelated success never clears an error; external writes and unknown operations are not automatically reconciled.

A corrected internal parameter issue shows the current processed result; its original failure and subsequent calls stay in closed operation details with a correction count. While the current internal phase is still being reconsidered it remains spinning. Changed follow-up date/time or changed briefing content is labeled adjusted; time changes explicitly show before → after in simulated time. Pending calls, missing results, unresolved errors and whole-turn failures retain their own states. A partial adjustment remains disclosed even when another operation is still unresolved.

Display subjects use the corrected operation's metadata, without moving or rewriting original records. Matching is local to the current turn, so a separate later owner instruction does not rewrite the earlier outcome. No business action, model retry, source-reference implementation or follow-up horizon change is introduced by this presentation revision.

## Main integration (2026-11-15)

The combined source preserves main `75e85ac1` (voice input, continuous overview/source wallpaper, live phone clock, rollback/fork controls and the legacy feedback-tool removal) and local `10880a82` (notification streams, distinct avatars, source-linked processing/Now, concise live progress with correction history, copyable source references and future follow-up admission). UI identity is `2026.11.15.1`; original presentation remains the compatibility default.

New Agent catalogs continue to exclude `agent.interaction.respond`; the protected legacy HTTP endpoint remains. Ordinary final replies, source briefings and existing business receipts retain their separate roles. In realtime mode a future registration can wake when the run's live clock reaches it; a completed run does not stay alive or advance merely because a follow-up exists. Active voice capture/transcription protects continuous notification following, alongside existing draft/keyboard/user-input checks; explicit manual steps retain their foreground behavior.

Calendar queries still return all accounts together; official DeepSeek routing, native rollback and seeded continuation remain. Follow-up admission is documented as ADR 0011, leaving main's ADR 0010 phone-clock identity intact. Generated catalogs/downloads and document translation hashes are rebuilt from the combined contracts. Frozen experiments and deployed services are not upgraded by this source merge. See the [integration record](../../../planning/2026-11-15/main与本地通知流整合.md) for actual test scope; earlier browser/model evidence remains historical.

## Shared Xiaoyi wallpaper (2026.11.19.1)

Xiaoyi desktop, Overview and its details, notifications/lock and conversation use the same displayed wallpaper. The inherited OS default resolves to the bundled current Luma image; explicit wallpaper choices propagate to every surface through a one-way presentation projection. Saved layout and Original remain unchanged. Desktop slide and overlay same-paint entry remain distinct motion policies, independent of the shared image.

## Inline feedback overlays (2026.11.19.2)

Inline feedback and compact status float outside layout flow. On desktop they sit above the complete bottom dock, preserving pinned Apps and input positions through progress, long replies, expansion and collapse. A separate × hides either form for the current request across surfaces, without changing history, parent linkage, pending proposals or runtime work. Same-request updates stay hidden; a new request reopens feedback.
