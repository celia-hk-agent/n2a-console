# Agent-era OS UI/UX design system

<p class="design-intro">Understand the system through maps, actual screens and interaction paths; expand each section for its complete rules.</p>

<p class="design-provenance">Active contract · Xiaoyi V3 2026.11.19.2 · Chinese by default · Visuals and rules maintained together</p>

<details class="design-rules"><summary>Scope, version and historical context</summary>

Status: active design contract, reviewed 2026-11-19 for `xiaoyi-v3` revision `2026.11.19.2`. This document defines the current product and presentation rules. It is not evidence that every rule has passed product, accessibility or device acceptance. Read the [delivery ledger](../../planning/STATUS.md) for verified scope and open gates.

Luma is the historical design reference; 小艺 is the current Chinese assistant name. The product retains the Luma continuous-glass language and now prioritizes HarmonyOS desktop identity. Original remains a compatibility renderer. Celia V1/V2 retain archived code and frozen builds; their current-runtime URL parameters resolve to original. Shared modules used by Xiaoyi remain supported. Earlier dated design rules are historical where they conflict with this contract; implementation chronology is in [UI variants](../docs/api/ui-variants.md).

</details>

## 1. Product purpose and information hierarchy

<div class="design-visual" role="group" aria-label="System map · Three entry points, one shared context">
<p class="design-kicker">System map · Three entry points, one shared context</p>
<div class="design-grid"><div class="design-node"><small>Change → decision</small><b>Stay informed</b><span>Lock / notifications<br>Consequential updates and actions to authorize</span></div><div class="design-node"><small>Domain → conclusion</small><b>See the situation</b><span>Overview<br>Personal relevance, impact and next steps</span></div><div class="design-node"><small>Intent → progress</small><b>Give direction</b><span>In-place input / Xiaoyi chat<br>Set goals, revise conditions and follow up</span></div></div><div class="design-trunk" aria-hidden="true"></div><div class="design-shared"><strong>Shared state · Implemented foundation</strong><span>Linked sources → proposals and drafts → versioned approvals → action receipts<br>One proposal stays consistent across entry points; model prose is not a receipt.</span></div><div class="design-target"><b>Target architecture</b>Persistent matters, responsibility agreements and cross-domain resource coordination remain incomplete and require validation.</div>
</div>

<details class="design-rules"><summary>Product principles and architecture limits</summary>

**The user sets direction; the system carries the work forward.** Show the information that improves a decision or establishes what is being handled. Do not require user action merely to acknowledge every event. Importance includes consequential information, not just approval requests.

A useful domain summary answers: what changed, why it matters to this person, and what follows. Present a concrete conclusion first; reveal facts, reasoning, provenance and options when opened. Distinguish an observed fact, an Agent assessment, a proposed action and a verified result. Do not present a proposal as completed work or use model prose as an execution receipt.

Routine progress belongs in compact summaries; actual exceptions deserve attention. No decorative completion percentages, empty Bot directories, repeated approval requests or identical “view grouped topics” buttons. Genuine execution and responsibility remain visible: task, responsible actor, artifact, blocker and next step. News, entertainment and ordinary conversation need not become tasks.

Long-term domain attention, a continuing matter and a concrete execution task are different concepts. They should share facts and results rather than contradict each other. Persistent matter coordination and responsibility agreements are [product direction](../docs/api/personal-center-evolution.md); the current renderer and snapshot tools do not implement that complete architecture.

</details>

## 2. Surface responsibilities

<div class="design-visual design-grid design-gallery" role="region" tabindex="0" aria-label="Actual screenshots of three primary surfaces; horizontally scrollable">
<figure><img src="../../planning/2026-11-11/reference/product-ui/notifications.webp" alt="Notification center with clock, folded Now, App messages and compact action requests with Allow" width="684" height="1520"><figcaption><strong>Lock / notifications</strong> Updates and actions stay together; scan first, read originals on demand.</figcaption></figure><figure><img src="../../planning/2026-11-11/reference/product-ui/overview.webp" alt="Overview with a full-width interest feed and work, finance, life, schedule and execution modules" width="684" height="1520"><figcaption><strong>Resident overview</strong> Organize the situation by domain; modules are optional.</figcaption></figure><figure><img src="../../planning/2026-11-11/reference/product-ui/chat.webp" alt="Xiaoyi conversation with the same Mom and project-team proposals and conversation history" width="684" height="1520"><figcaption><strong>Xiaoyi conversation</strong> Continue the same matter; open complete history when needed.</figcaption></figure>
</div>

<p class="design-provenance">All screenshots: Xiaoyi V3 2026.11.11.7, read-only Luma scenario replay. Data is fictional; the displayed date is simulated. Screenshots retain the Chinese UI; captions explain them in English. Open an image for full size.</p>

[Capture provenance and version](../../planning/2026-11-11/reference/product-ui/sources.json) · [Crop provenance](../../planning/2026-11-11/reference/design-guide/sources.json).

<details class="design-rules"><summary>Surface responsibilities and integration limits</summary>

| Surface | First read | Interaction and continuity |
| --- | --- | --- |
| Desktop | Time/date, useful widgets, applications | Four hotseat apps above the compact Xiaoyi entry; tap to type in place, hold to speak |
| Lock / notification centre | Date/time, folded Now, chronological App groups | One notification presentation; source and recommendation share one surface; full source/details open on demand |
| My Overview / negative-one page | Personal domain conclusions and meaningful changes | Resident adjacent system page; right swipe from primary desktop enters, left swipe returns; settings controls density and modules |
| Xiaoyi conversation | Short greeting, concise action requests, shared history | Open a request for the complete editable draft; stable reading position, follow-latest when chosen; no forced scroll while inspecting older content |
| Domain / proposal detail | Evidence, alternatives, exact action and outcome | Return to the same context; versioned drafts, explicit options, Allow/Cancel, genuine warnings and receipts |
| Settings | Presentation and module choices | Full/compact, hide amounts, larger text and reduced transparency; these never expand execution permissions |
| Studio | The phone and current situation | Presentation mode reduces developer chrome; development retains tasks, Agent controls, logs and evidence using the same mounted phone |

The simulated lock view is not an authentication boundary. Real lock-screen privacy, presence and command authorization require SystemUI/ROM work.

</details>

## 3. Navigation and resident state

<div class="design-visual" role="group" aria-label="Navigation · Page position and finger direction are distinct">
<p class="design-kicker">Navigation · Page position and finger direction are distinct</p>
<div class="design-grid design-nav"><div class="design-node"><small>Resident page on the left</small><b>Overview</b><span>Keeps content and reading position</span></div><div class="design-node design-node-main"><small>Starting point</small><b>Home</b><span>System widgets and favorite Apps</span></div><div class="design-node"><small>Pages on the right</small><b>More Apps</b><span>Existing home pagination</span></div></div><div class="design-nav-directions"><div><b>From Home: swipe right → Overview</b>Swipe left in Overview → Home. This is a resident page, not a modal.</div><div><b>Open matter → details → original context</b>Keep the draft and version; navigation does not cancel backend work.</div></div>
<p class="design-note">Typing, vertical reading and open details must not be interrupted by page gestures. One bottom indicator is rendered at the physical phone viewport.</p>
</div>

<details class="design-rules"><summary>Resident state, gestures and indicator rules</summary>

Overview is positioned to the **left** of the primary desktop. A finger moving right reveals it; a finger moving left returns to the desktop. Desktop left swipe continues to other App pages. Lock/notification right-swipe entry is retained. The overview header's Home action returns to desktop.

Desktop entry retains the adjacent-page translation. Notification/lock entry replaces the full-screen surface in the same paint rather than exposing the desktop before sliding in. Xiaoyi desktop, Overview (from every entry, including details), notifications/lock and conversation share one displayed wallpaper. The inherited OS default resolves to the bundled current Luma image in Xiaoyi; explicit custom images remain first choice and propagate to all these surfaces before paint. The projection never writes back launcher configuration or changes Original. Preserve the reading scrim. Entry changes neither execution authority nor real lock-screen authentication policy.

Keep overview mounted and subscribed while away, preserving the content DOM and reading position within the run. Hidden content is inert, cannot receive clicks, and must not claim status/navigation foreground or mount competing input/detail handlers. Page transitions translate horizontally without a modal dimmer. Keyboard entry, microphone controls, open details and vertical scrolling do not trigger the page swipe. Gesture thresholds and pointer cancellation belong in the shared gesture implementation.

This is resident UI state within the simulator document. It is not an OS daemon or disk-backed restoration after refresh. Full navigation and draft restart recovery remain separate work. Xiaoyi display settings alone persist on this device across tasks and refreshes on the same origin: density, amount privacy, text size, transparency and explicitly selected modules. Only known boolean fields are restored; missing module settings retain their enabled defaults. If host storage is unavailable, settings remain in memory for the current view. No business facts or authority are persisted by this preference store.

Show one bottom navigation indicator. The phone viewport renders it above active Xiaoyi pages and an open keyboard; the system suppresses only its indicator ink and retains its gesture hit area. Ordinary desktop and App states use the system indicator. Page Surfaces, including hidden resident pages, draw none. The indicator stays at the physical screen bottom as input content resizes.

</details>

## 4. Overview: conclusions first, detail on demand

<div class="design-visual" role="group" aria-label="Overview anatomy · Information should support judgment">
<p class="design-kicker">Overview anatomy · Information should support judgment</p>
<div class="design-split design-split-phone"><figure><img src="../../planning/2026-11-11/reference/product-ui/overview.webp" alt="Current overview with full-width interest feed, paired domain modules and exact test counts" width="684" height="1520"><figcaption><strong>Current scenario screenshot</strong> Illustrates reading structure, not live markets or proactive retrieval.</figcaption></figure><ol class="design-legend"><li><b>Give news room to explain the event</b><span>One leading story from each of three chosen lists. Specific headlines precede expanded lists and sources.</span></li><li><b>Show a conclusion and what follows</b><span>An earlier demo protects dinner and travel. State who must respond and what has not been executed.</span></li><li><b>Numbers need context; status needs evidence</b><span>Finance names time and benchmark; tests show 48/52. Returns and progress here are fixed scenario data.</span></li><li><b>Preferences change reading, not authority</b><span>Modules, rich/minimal density and amount privacy live in settings. Learned preferences never expand permissions.</span></li></ol></div>
</div>

<details class="design-rules"><summary>Domain requirements and current data limits</summary>

Six resident domains are enabled by default, in this order: full-width Following → Work / Finance → Life / Calendar → full-width Background. Only an explicit user setting hides a module; missing data in the current task must not remove its place. Full mode shows more domain evidence; compact mode keeps one important fact or short status per enabled domain, allowing natural wrapping with larger text. Do not rotate essential information out of sight. Configuration belongs in settings rather than the overview header.

When data is absent, retain a compact card with an accurate state such as “No updates available”, “Nothing to follow up”, “No asset data”, “No trips or orders” or “No upcoming events”. Absence does not establish that a source is disconnected, being scanned or already handled. Empty details explain the missing records and offer existing back, customization or calendar navigation, never an unavailable connection control. Expired records remain “Awaiting update · view history”, distinct from data never supplied. Do not import another scenario’s holdings, news or curves to fill a gap.

| Domain | Compact visual subject | Expanded content and boundary |
| --- | --- | --- |
| Following | Full-width strip: the top item from each of three selected lists | Interest/work/investment/world/local lists, sources, facts and personal relevance; “你关心的，就在眼前” expresses the purpose |
| Work | Deliverable, current conclusion and meaningful progress | Evidence, missing dependencies and prepared actions; complete drafts and Allow live in the work detail, not in the narrow overview tile |
| Finance | Value/change and a time-labelled curve with a baseline | Contributions, exposure versus a user boundary, relevant events; deterministic calculation separate from Agent analysis |
| Life / travel | Arrival, disruption or next practical change | Orders, routes, accommodation, refunds and outstanding follow-up; received funds require receipts |
| Calendar | Time and commitment | Current events and consequences; avoid duplicating every notification |
| Background | Meaningful execution state | Responsible actor, artifact, real test counts, blockers and follow-up; no unsupported percentage for open research |

Hiding the work draft is progressive disclosure, not dismissal or approval. Open the existing work card to inspect/edit/allow the same proposal. Notification, Now and conversation access remains. The work card selects only proposals linked by sources in a current `work` briefing, not by App identity or pending-list order. Unclassified proposals remain available through notifications and background activity. Explicit source linkage is not a general matter-classification engine.

Portfolio, news, delivery and build content in `luma-world-task` are labelled fixtures. They demonstrate reading structure, not live brokerage access, proactive search, Feishu delivery or CI. Real feeds require connector coverage, freshness, provenance and failure states. Never imply all personal context is available merely because the mockup is comprehensive.

</details>

## 5. Notifications and Now

<div class="design-visual" role="group" aria-label="Notification anatomy · Matter first, action second">
<p class="design-kicker">Notification anatomy · Matter first, action second</p>
<div class="design-split"><figure><img src="../../planning/2026-11-11/reference/product-ui/notification-closeup.webp" alt="Feishu team and Mom notification crop: source and message above, compact action request and trailing Allow below" width="609" height="330"><figcaption><strong>Source notifications</strong> Source, message and recommendation share one continuous surface.</figcaption></figure><ol class="design-legend"><li><b>Above: source, matter and time</b><span>Preserve authentic App identity and message context; combine App grouping with arrival order.</span></li><li><b>Below: a concise action request</b><span>For example, “Reply that I plan to arrive at 19:00.” Prefer 12–18 Chinese characters; the full draft is in detail.</span></li><li><b>Trailing control: allow this action</b><span>Direct execution requires a known recipient and a complete, eligible request. Plain information gets no extra control.</span></li></ol></div>
</div>

<div class="design-visual" role="group" aria-label="Now and source notifications · One proposal, two reading purposes">
<p class="design-kicker">Now and source notifications · One proposal, two reading purposes</p>
<div class="design-split"><figure><img src="../../planning/2026-11-11/reference/design-guide/now-closeup.webp" alt="Folded Now with two matters and compact requests; only its header has Allow all" width="609" height="299"><figcaption><strong>Now starts folded</strong> Scan the key matters together; open a row for its proposal details.</figcaption></figure><ol class="design-legend"><li><b>Larger matter, smaller action</b><span>Separate what the matter is from what approval will do, without repeating the incoming message.</span></li><li><b>One Allow all in the header</b><span>No row-level Allow. Direct batch execution requires the complete pending scope and all eligible requests to be visible.</span></li><li><b>Incomplete scope opens review</b><span>Hidden requests, edited drafts or changed versions cannot be silently authorized. Preserve per-action outcomes.</span></li></ol></div>
</div>

<details class="design-rules"><summary>Full layout and batch-approval rules</summary>

Notifications combine App grouping **and** time ordering. Do not introduce a “by App / by time” mode switch. Avoid a second independent feed below the overview. Preserve actual source identity, latest arrival order and expandable original groups.

Now starts folded. Each pending-action item has a leading channel icon, a larger short matter/party title and a smaller **action request**, such as “回复可以到家” or “回复资料已收到”. Prefer a fresh, proposal-linked matter title such as “明天下午3点会议资料确认”. The title explains the matter; the request explains what Allow will do. Do not repeat the full incoming notification or outgoing draft in the compact row. A safe title fallback may use a short subject/calendar title or clearly truncated source excerpt; it must never be mistaken for the action request. Open the row to inspect the complete editable draft and exact target.

Folded Now has one header-level **Allow all**, replacing the pending count; no individual Allow buttons in its rows. A row opens its details. Bulk execution requires the complete pending set and every qualifying action request to be visible without truncation. Freeze the reviewed scope, versions, requests, actions and exact edits; otherwise the first interaction opens details without approving. Hidden requests, changed versions, ambiguous scope, failures and uncertain outcomes stop direct batch execution and retain exact results. See [UI contract](../docs/api/ui-variants.md) and [ADR 0007](../docs/engineering/decisions/0007-action-request-approvals.md).

Source notifications use a continuous grid: App icon; sender/matter and trailing time; body on the next line; a full-width compact recommendation strip below. Only actionable recommendations add the small blue Allow button. Ordinary information has no redundant Agent request. Keep required source context visible with its pending proposal, including a retained source that was dismissed in storage; this does not replay a heads-up or mark it unread.

</details>

## 6. Approval, amendment and control

<div class="design-visual" role="group" aria-label="Approval path · Review depth follows the action">
<p class="design-kicker">Approval path · Review depth follows the action</p>
<div class="design-shared"><strong>The user sees an update or recommendation</strong><span>Distinguish information, one simple message and an action that requires review.</span></div><div class="design-branch"><div class="design-node"><small>A · Information only</small><b>Present it</b><span>No executable action means no artificial approval request.</span><em>Reading is sufficient</em></div><div class="design-node"><small>B · One simple message</small><b>Short request + Allow</b><span>Known recipient and complete conditions; currently WeChat, email or Feishu only.</span><em>Allow → execute and report</em></div><div class="design-node"><small>C · Review required</small><b>Open details first</b><span>Multiple actions, alternatives, non-message actions, edits or an ineligible request.</span><em>Review / edit → Allow or Cancel</em></div></div><p class="design-flow-end"><b>After execution</b>　Only a verified result is complete. Failure or unknown delivery keeps the context and prevents blind resending.</p>
</div>

<div class="design-visual" role="group" aria-label="Expanded view · Exact recipient, complete text, direct editing">
<p class="design-kicker">Expanded view · Exact recipient, complete text, direct editing</p>
<div class="design-split"><figure><img src="../../planning/2026-11-11/reference/design-guide/approval-closeup.webp" alt="Expanded work proposal showing the Atlas team Feishu target, an editable complete message and Allow and Cancel" width="628" height="392"><figcaption><strong>Actual proposal editor</strong> The full draft is immediately editable; no preliminary Edit button.</figcaption></figure><ol class="design-legend"><li><b>Show recipient and channel</b><span>A mismatched notification identity cannot authorize a different execution target.</span></li><li><b>Edit the same proposal</b><span>The old action request becomes invalid. Approve the checked edited draft without another confirmation.</span></li><li><b>Submission is not completion</b><span>Keep version checks and actual receipts. This screenshot is pending approval; nothing was sent.</span></li></ol></div>
</div>

<details class="design-rules"><summary>Direct approval, versions and draft-editing rules</summary>

Every Allow must disclose the action and its actual recipient visibly, not only in an accessibility label or hidden detail. A source notification can supply that identity only when its channel and recipient match the executable action; otherwise open detail to verify the target first. For one simple message to a known recipient, a valid short request can authorize the stated intent even when the outgoing body is long; the complete versioned draft remains one expansion away. For example, a source identifying Mom plus “回复可以到家” can accompany Allow. An incoming headline alone, “拟回复”, or a truncated opening of the draft cannot describe that intent.

An optional proposal `actionRequest` stores the model-authored request with the proposal version. It is single-line metadata of at most 80 characters; the compact display budget is much smaller: prefer 12–18 Chinese characters, with a target ceiling of 20 full-width characters. Keep the action and consequential conditions, amounts or commitments. Do not shorten by cutting off draft text or omitting a condition that changes the decision. Metadata is neither execution evidence nor proof that the model understood the draft correctly.

A missing, invalid or over-budget request, an unresolved target, multiple actions, any selectable alternatives, `needsReview`, a local body edit or any non-message action must open review first. Direct compact approval currently supports only one WeChat, email or Feishu message with a known target and a qualifying request. Local edits invalidate the model's old request: show “发送修改后的回复” and open the user-modified draft for review. The Allow button in that expanded editor can submit the checked draft directly, without a second confirmation. Do not keep displaying the old intent over changed text. Calendar changes and complex plans remain in detail review.

Editable drafts are directly editable when the runtime advertises the capability. No prerequisite Edit button or explicit Take over action. Source navigation can open the original App; the product must not claim full manual-operation reconciliation until implemented. Preserve expected versions, atomic edits, options, uncertain delivery and actual action receipts.

Expanded approvals contain scope, direct draft, Allow/Cancel, necessary warnings, receipt and recovery. No duplicate command field, extra bottom Collapse row, Change conditions or Open original App control inside the approval form. Existing action headings/option legends fold the card; source navigation remains on its source. Shared state prevents contradictory drafts across notification, overview and chat.

Continuous delegation must be an explicit responsibility/authority agreement. Preference learning, summarization or voice input never silently broadens permissions. Present only the policy and execution capabilities actually provided by the runtime.

</details>

## 7. One in-place command entry

<div class="design-visual" role="group" aria-label="Continuous input · One entry point without losing the scene">
<p class="design-kicker">Continuous input · One entry point without losing the scene</p>
<div class="design-inline-states"><span>Tap: type in place</span><i aria-hidden="true">→</i><span>Send: link to the turn</span><i aria-hidden="true">→</i><span>Feedback: continue or finish</span></div><div class="design-comparison"><figure><img src="../../planning/2026-11-11/reference/product-ui/typing.webp" alt="The notification capsule rises above the keyboard while composing a request to leave Mom unanswered and move the demo to 17:40" width="684" height="1520"><figcaption><strong>Compose in place</strong> Notifications remain in view. The same capsule accepts text; this draft was not submitted.</figcaption></figure><figure><img src="../../planning/2026-11-11/reference/product-ui/chat.webp" alt="Xiaoyi page with the same pending suggestions and history and only one bottom navigation indicator" width="684" height="1520"><figcaption><strong>Enter full chat when needed</strong> Continue the same state and history with more room to read.</figcaption></figure></div>
<p class="design-note">Hold to talk, release to submit, slide up to cancel. Ask only about consequential ambiguity. Questions, approvals and unknown results remain recoverable when transient feedback recedes.</p>
</div>

<details class="design-rules"><summary>Input lifecycle and protocol limits</summary>

Use “发消息，或按住说话”. Tapping replaces the label with the caret in the **same** glass capsule; the keyboard lifts it. Text replaces the mic with Send. Multiline grows as needed. Do not add a secondary panel or automatically switch to conversation.

The entire empty input, including padding and an opened empty text area, supports holding to speak without aiming at the microphone. Desktop, overview, lock/notification and full conversation share this gesture. Existing drafts keep native selection and editing. Read-only replay shows explicitly labeled non-recording gesture feedback. Hold-to-talk, release-to-submit and slide-up-to-cancel use the existing recognizer lifecycle. A tap never records. Cancellation, no final transcript and recognition failure never send. Browser speech is not proof of on-device speech quality. See the [command contract](../docs/api/inline-command.md) for exact timing, protocol and limitations.

Use request/turn-linked feedback for accepted, queued, working, question, failure and result. Feedback floats outside layout flow; desktop keeps its four pinned Apps and input geometry fixed, with the card above that dock. Collapse keeps a compact status; a separate × hides it completely for the current request across surfaces. History, approvals and follow-up context remain available. New requests reopen feedback. Only an explicit completed answer with no unresolved action may recede; questions, uncertainty and approvals remain recoverable. Follow-up retains its parent turn. Clarify only a consequential ambiguity grounded in actual available records; do not invent a second meeting to force a demo question.

Home uses the existing `overview` protocol context and reports no hidden notifications as visible. The current protocol does not distinguish home provenance from domain overview. Unknown-send retry reuses the same identity; changing pages does not cancel backend work.

</details>

## 8. Material, typography and layout

<div class="design-visual" role="group" aria-label="Visual hierarchy · Readable content, light controls">
<p class="design-kicker">Visual hierarchy · Readable content, light controls</p>
<div class="design-layers"><div><div class="design-swatch design-swatch-wallpaper">01　Environment</div><b>Darkened wallpaper</b><p>Atmosphere and depth without competing with text contrast.</p></div><div><div class="design-swatch design-swatch-content">02　Content</div><b>A stable reading layer</b><p>Type hierarchy separates source, matter and action; reduce nesting.</p></div><div><div class="design-swatch design-swatch-control">03　Controls</div><b>Light glass controls</b><p>Clear boundaries and reach; blue emphasizes real primary actions.</p></div></div><div class="design-measure"><div><b>390 px</b><small>Luma surface design width</small></div><span aria-hidden="true">→</span><div><b>Scale once</b><small>Home uses native coordinates</small></div><span aria-hidden="true">→</span><div><b>360 × 800</b><small>Native simulator canvas</small></div></div>
<p class="design-note">The swatches illustrate layer roles, not a new phone skin. Review typography, material and target geometry against actual screenshots, shared styles and the dimensions below.</p>
</div>

<details class="design-rules"><summary>Dimensions, text budgets and material rules</summary>

Use the shared darkened prismatic wallpaper, stable content surfaces, restrained translucent navigation/controls, soft elevation and fine highlights. Maintain one material boundary for source and suggestion; do not nest blurred plates. Neutral text hierarchy does the work; blue emphasizes executable primary actions, amber/red actual attention or failure, green verified completion. No notch or Dynamic Island.

Reuse `ui/liquidGlass.css`, `ui/workspaceGlass.css` and the scoped Xiaoyi styles. The browser implements a CSS interpretation of glass, not native optical rendering. Do not increase blur/transparency instead of fixing hierarchy, alignment or text density. Avoid animated full-screen blur and per-frame displacement effects.

The native simulator canvas is 360 × 800. The imported Luma phone surface is authored at 390 px and scaled once to 360 px. Desktop lives in native coordinates. Never apply a second zoom to the desktop capsule. Numbers below distinguish these coordinate spaces; outer Studio preview scaling is additional.

| Element | Current geometry | Constraint |
| --- | --- | --- |
| Desktop capsule | 46 native CSS px single-line; 44 px mic/control; 14 px symmetric side insets | Border-box available width, no nested zoom; all children contained |
| V3 surface capsule | 50 design px single-line; 48 px control; 36 px visible circle | Approximately 46.2 / 44.3 / 33.2 native px; multiline/large text may grow |
| Compact recommendation | 32 design px minimum; Allow target 49 px wide | Approximately 29.5 × 45.2 native px; a deliberate density exception, not a hidden 44 px target |
| Large-text recommendation | 48 design px minimum target | Restore legibility and control space; allow two lines without shrinking text or overlapping adjacent targets |
| Expanded approval bottom inset | Notification/chat/group 12 design px; Now/detail 10 px | Measure button-to-card spacing, not only horizontal overflow |
| Lock clock | 88 design px, 52 when keyboard is open | Date/time remain present even with no notifications; header scrolls with feed |

Budget the action request against the actual available line width. A normal notification offers about 239 design px at 11 px type (about 21 full-width Chinese characters); chat offers about 259 px at 12 px (about 21). At 15 px large text, the notification line holds only about 15–16 characters, so allow two lines. These are layout estimates, not universal character guarantees: mixed scripts, punctuation, font metrics and viewport scaling require measured fit. Normal rows may wrap naturally for unusual glyphs or narrow space. Never hide part of a request behind an ellipsis while leaving it directly approvable.

Use a local system font stack with Chinese coverage, no remote font dependency. Prefer intrinsic content height, clear title/body/metadata hierarchy and continuous rounded silhouettes. Avoid extra square icon plates. Notification side insets and layout rules remain scoped; historical renderers do not inherit V3-specific dimensions by accident.

</details>

## 9. Artwork and identity

<div class="design-visual" role="group" aria-label="Consistent identity · Traceable system and App artwork">
<p class="design-kicker">Consistent identity · Traceable system and App artwork</p>
<div class="design-split design-split-phone"><figure><img src="../../planning/2026-11-11/reference/product-ui/home.webp" alt="Home with HarmonyOS-priority system icons and four favorite Apps above the Xiaoyi entry" width="684" height="1520"><figcaption><strong>Current home screen</strong> Keep native contours, proportions and alpha; no extra square plates.</figcaption></figure><ol class="design-legend"><li><b>System icons: HarmonyOS first</b><span>Use verified sources. Label reference crops with unknown builds instead of claiming a full latest-system extraction.</span></li><li><b>Third-party Apps: authentic logos</b><span>Keep source identity recognizable across notifications, chat and home; avoid generic square substitutes.</span></li><li><b>Separate static art from live values</b><span>Time, weather and dates come from state; static artwork is not real-time data.</span></li></ol></div>
</div>

<details class="design-rules"><summary>Artwork provenance and component responsibilities</summary>

Desktop system identities prioritize verified current Huawei artwork; preserve authentic third-party logos. [Launcher provenance](../os/assets/app-icons/README.md) distinguishes official assets from user-reference crops with unknown system build. Do not claim every icon is extracted from the latest HarmonyOS. Preserve alpha, aspect ratio and native rounded contours, with one mask and no second square frame.

`AppIcon` serves desktop, hotseat, folders, drag previews, splash and recents. `AppBadge` serves notifications, suggestions, chat and news sources through its [separate registry](../phone/ui/xiaoyi-v3/assets/app-icons/README.md). A system-skin mapping does not rename a service or change capabilities. Static calendar/clock artwork does not show live time; widgets and status do.

</details>

## 10. Accessibility and state coverage

<div class="design-visual" role="group" aria-label="State matrix · Requirements, not a list of passed checks">
<p class="design-kicker">State matrix · Requirements, not a list of passed checks</p>
<div class="design-states"><div class="design-state"><b>Idle</b><p>Keep time, system status and input; do not invent filler.</p></div><div class="design-state"><b>Overload</b><p>Fold priorities and group sources; originals remain accessible.</p></div><div class="design-state"><b>Waiting / approval</b><p>Say who or what is awaited; never imply completion.</p></div><div class="design-state"><b>Failure / unknown</b><p>Show impact and recovery; never blindly resend unknown delivery.</p></div><div class="design-state"><b>Completed</b><p>Show an evidence-backed result; only resolved feedback may recede.</p></div><div class="design-state"><b>Large type / narrow screen</b><p>Allow wrapping and target growth; do not shrink or truncate conditions.</p></div></div>
<p class="design-note">Check each state with the keyboard, return position, reduced transparency and navigation. These are acceptance dimensions; device and longitudinal evidence remains outstanding.</p>
</div>

<details class="design-rules"><summary>Accessibility and state-inspection requirements</summary>

Keep keyboard focus visible, IME input intact, disabled states truthful and reduced-motion/transparency fallbacks effective. General primary controls target 44 native px; the compact recommendation exception above must remain explicit. It is an unresolved ergonomic tradeoff requiring device review, not an accessibility certification.

At minimum inspect normal/large text, narrow viewport, long Chinese copy, empty, overloaded, pending, waiting, failed, uncertain delivery and completed states. Check child containment, readable drafts, keyboard-up controls, touch gestures, preserved reading position, reduced transparency, and the effect of changing pages while work continues. Empty lock/notification views keep time, wallpaper, system status and command entry; do not invent filler widgets.

Use pointer events for continuous gestures and honour cancellation. Freeze auto-follow when reading history or raw evidence. Activity timelines show public action names, real status and source-backed explanations; raw tool JSON stays closed by default. Never present hidden model reasoning.

</details>

## 11. Verification and engineering handoff

<div class="design-visual" role="group" aria-label="Evidence layers · Pictures explain design, not runtime acceptance">
<p class="design-kicker">Evidence layers · Pictures explain design, not runtime acceptance</p>
<div class="design-evidence"><div class="design-node"><small>01 · Functions and contracts</small><b>Unit / integration</b><span>Verify versions, authority, state and boundaries; not actual model understanding.</span></div><div class="design-node"><small>02 · Visuals and continuity</small><b>Deterministic replay</b><span>This page’s screenshots belong here; they do not prove delivery or live data access.</span></div><div class="design-node"><small>03 · Actual tasks</small><b>Live model trials</b><span>Separately test understanding, tool choice, execution and receipts.</span></div><div class="design-node"><small>04 · Sustained product use</small><b>Device / longitudinal</b><span>Reach, legibility, interruption burden and recovery remain to be validated.</span></div></div>
</div>

<details class="design-rules"><summary>Evidence, delivery and maintenance requirements</summary>

Separate unit/integration checks, deterministic replay, live model trials and real-device/longitudinal validation. None substitutes for another. Record source baseline/patch, UI revision, build identity, scenario, tested states, result and limits. A passing screenshot or task score does not establish full product quality.

Preserve old designs/builds, update affected canonical contracts and the delivery ledger in the same change, then verify links and meaningful behavior. Follow the [maintenance contract](../docs/engineering/maintenance.md). User burden is the product measure: time spent understanding, issuing instructions, reviewing, correcting, checking and recovering after interruption—not clicks alone.

</details>

## 12. References and ownership

- [Current product guide](../infra/content/luma.md): rationale and current entry points; [historical design boards](../infra/content/design-history.md) are archived separately.
- [UI variants](../docs/api/ui-variants.md): renderer ownership, transport, version and compatibility.
- [Desktop contract](../docs/api/launcher-widgets.md): widgets, gesture, persistence and provenance.
- [Observation contract](../docs/api/observations.md): fixture/live boundary and data expiry.
- [Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials), [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/), [visual reference](https://github.com/nikdelvin/liquid-glass): design references, not conformance evidence.

UI/Product maintains this contract; Runtime owns authority and receipts; OS owns platform integration; Infra owns deployment. Roles are responsibilities, not appointed people. Historical sources remain in Git and dated records; current requirements are maintained here rather than appended as contradictory revision notes.

## 13. Operator Agent activity and real phone compatibility

### Agent activity feed

Use a vertical progress timeline with a persistent follow-latest control. Group consecutive operations by their user-facing purpose, such as reading related emails, checking a calendar, or preparing a proposal. Default cards show a neutral action title from tool start, relevant subjects and the recorded status; complete tool calls, model-round labels, arguments, responses and diagnostics are folded inside each step. Keep failures and unconfirmed results visible in the overview. Keep the current step spinning between tool calls, including after a successful response, until a following step begins or the turn ends. Show a completion check only for steps with recorded successful results after that transition; retain failures and missing results without a success check. Respect reduced motion for the spinner. A prepared proposal is distinct from executing its actions. Keep one stable step across live start/result updates, retain every original operation for disclosure, and pause following when users open operation details. Recorded public model explanations and final answers retain their original text and order. Summaries derive from existing records without additional model requests.

### Simulated phone calls

Keep the original dial pad and phone navigation. Use the Phone App /in-call route for a Liquid Glass call page within the native 360 × 800 device, reserving the system bars. Keep audio and transport alive when users navigate to another app. A compact status-bar return control opens the call again; a new call opens it once rather than repeatedly stealing focus. Present number and true connection state first, then an independently scrolling spoken transcript, with a clearly red 44 px hangup target. Label received NPC subtitles as ASR and own Agent text as sent speech. Play the transmitted WAV bytes, never synthesized subtitle text. New live NPC and assistant utterances play automatically in order, without a play/replay toggle. Call history uses the same service facts as Agent tools and the call page.

### Native phone and world actors

Calls use the existing phone app and dialpad. The task's routes select human or NPC destinations. Credentials and target authorization are infrastructure configuration. Scenario selection uses the existing Studio task list and launch flow. The phone displays actual connection state, incoming Answer/Hangup controls, participant/assistant utterances, and interim ASR until final speech arrives. Keep the red hangup control available. NPC audio is queued automatically by the persistent parent document. The phone shows local recognition, reply generation, synthesis, speaking/listening or waiting; remote processing appears as waiting. Call headers and footers omit simulation and automatic-playback labels. Human-call audio plays through the remote phone.


## 14. Optional presentation and fact freshness

Original and Xiaoyi share one business state; optional artwork, CSS and widgets apply only after the shared lazy host accepts Xiaoyi. Loading failure preserves the original surface and current input. Changes are guarded again after loading, including composition, scripted typing, pending writes and uncertain delivery. Historical/unknown renderer parameters return to original.

Current cards use the Runtime clock and source validity; expired conclusions move to explicitly labeled history without deleting receipts or source records. Reduced-motion rules cover active surfaces. Native Feishu state, proposals and versioned message edits have one authority. See [ADR 0009](../docs/engineering/decisions/0009-optional-ui-native-state.md).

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

Calendar queries still return all accounts together; official DeepSeek routing, native rollback and seeded continuation remain. Follow-up admission is documented as ADR 0011, leaving main's ADR 0010 phone-clock identity intact. Generated catalogs/downloads and document translation hashes are rebuilt from the combined contracts. Frozen experiments and deployed services are not upgraded by this source merge. See the [integration record](../../planning/2026-11-15/main与本地通知流整合.md) for actual test scope; earlier browser/model evidence remains historical.
