# OS UI/UX for the Agent era

> Mainline integration candidate: original is default, Xiaoyi is optional. Screenshots are historical `.7` design references, not acceptance evidence for the integration build. See the [integration ledger](../../../planning/MAIN_INTEGRATION.md).

**The user directs; the system carries the process.** Turn changes scattered across Apps into an understandable situation, useful recommendations and actions with a follow-through. A brief instruction should continue the same context when the user changes their mind.

[Read-only Xiaoyi replay](/studio.html?review=reference&ui=xiaoyi-v3&task=luma-world-task&stage=8&surface=home) · [Design specification](../../design-system/MASTER.md) · [Status](../../../planning/STATUS.md)

<div class="product-gallery" role="region" tabindex="0" aria-label="Three historical reference surfaces">
<figure><img src="../../../planning/2026-11-11/reference/product-ui/home.webp" alt="Historical Xiaoyi home with system widgets, favorite Apps and input" width="684" height="1520"><figcaption><strong>Home · Start anywhere</strong><span>Familiar Apps with a readily available assistant.</span></figcaption></figure>
<figure><img src="../../../planning/2026-11-11/reference/product-ui/overview.webp" alt="Historical overview with following, work, finance and life" width="684" height="1520"><figcaption><strong>Overview · See the situation</strong><span>Swipe right from home; important conclusions come first.</span></figcaption></figure>
<figure><img src="../../../planning/2026-11-11/reference/product-ui/notifications.webp" alt="Historical notifications with time, folded Now and concise requests" width="684" height="1520"><figcaption><strong>Notifications · Make timely judgments</strong><span>The change and its useful next step stay together.</span></figcaption></figure>
</div>

<p class="product-caption">Preserved Xiaoyi V3 `2026.11.11.7` screenshots collected on 2026-11-11. Dates shown are simulated. News and holdings are fictional; replay controls do not execute.</p>

## 1. Overview: from information piles to judgment and next steps

Users should not have to connect a meeting change, failed preview tests, travel home and dinner themselves. Lead with **what changed, why it matters to me and what happens next**, then reveal evidence and actions on demand.

<div class="product-feature"><figure class="product-phone"><img src="../../../planning/2026-11-11/reference/product-ui/work-detail.webp" alt="Historical work detail with revised Atlas time and editable proposal" width="684" height="1520"><figcaption>Open Work to inspect the same matter.</figcaption></figure><div class="product-explanation"><p class="product-eyebrow">One scenario · Atlas demonstration</p><h3>Lead with the conclusion; keep the evidence close.</h3><ol class="product-steps"><li><strong>Identify the impact</strong><p>The 18:30 demo conflicts with leaving at 18:20; only 48/52 preview tests pass.</p></li><li><strong>Recommend a strategy</strong><p>Suggest 17:40–18:10, preserve travel and 19:00 dinner, and prepare a recording as backup.</p></li><li><strong>Give a definite next step</strong><p>Ask Maya first; update the calendar after agreement. A prepared draft is not a sent message.</p></li></ol><p class="product-aside">Keep the overview compact. Longer drafts and controls belong in detail. Information creates value by helping a decision and showing who will follow through.</p></div></div>

Each domain has its own visual emphasis: three chosen following lists lead with one item each; finance relates trends to exposure limits; life emphasizes arrival; background work shows outputs and blockers. Modules are optional and stable. Rich and concise layouts share underlying capabilities; density belongs in settings.

## 2. Notifications: see the action, reveal detail on demand

<figure class="product-closeup"><img src="../../../planning/2026-11-11/reference/product-ui/notification-closeup.webp" alt="Source message followed by a concise action request and small Allow" width="609" height="330"><figcaption>Source, change, request and control share one continuous surface.</figcaption></figure>
<div class="product-principles"><div><b>01</b><strong>Understand the matter</strong><p>Short titles identify the change; source and actual recipient remain visible.</p></div><div><b>02</b><strong>Allow a clear action</strong><p>“Reply that the materials arrived” stays beside a small Allow, without filling the notification with the draft.</p></div><div><b>03</b><strong>Check wording when needed</strong><p>Expand to edit and approve. Complex plans disclose scope first; folded Now has one Allow all.</p></div></div>

Let the system reduce reading burden while the user retains judgment. Compact requests normally use 12–18 Chinese characters, targeting no more than 20 full-width units. Exact drafts remain available; do not disguise truncated text as a summary. Long bodies alone need not force an extra click, but material qualifiers and commitments cannot be omitted.

Approval binds the actual recipient and current proposal version. Source mismatches require review. Edits invalidate the old request and reveal the revised draft before approval, without another redundant confirmation. Ordinary information has no extra permission request. Prepared is not sent; receipts determine outcomes, and uncertainty preserves the context.

## 3. Express intent in the current context

“Send a message, or hold to speak” is shared across selected Xiaoyi surfaces. Tapping turns the existing capsule into a field above the keyboard. Full conversation is available when the user wants longer history; it continues the same matters.

<div class="product-gallery product-gallery-pair" role="region" tabindex="0" aria-label="In-place input and full conversation"><figure><img src="../../../planning/2026-11-11/reference/product-ui/typing.webp" alt="Typing in the existing notification capsule above the keyboard" width="684" height="1520"><figcaption><strong>In-place input</strong><span>Keep notifications and constraints visible. This historical screenshot shows typing, not submission.</span></figcaption></figure><figure><img src="../../../planning/2026-11-11/reference/product-ui/chat.webp" alt="Historical full conversation with the same pending recommendations" width="684" height="1520"><figcaption><strong>Full conversation</strong><span>Continue the same proposals and history without repeating the background.</span></figcaption></figure></div>

Multi-turn interaction preserves existing conditions and changes only the relevant part. Resolve references from actual context and check what already happened. Ask only about consequential ambiguity. Distinguish received, working, waiting, failed and completed; unresolved work cannot disappear with a transient hint.

## 4. Behind the surfaces: four loops, one shared context

<div class="product-model" role="group" aria-label="Target architecture, not proof of complete implementation"><p class="product-eyebrow">Target mechanism · design diagram</p><div class="product-model-flow"><div><b>Understand change</b><span>Relate messages, materials<br>and schedules to matters</span></div><i aria-hidden="true">→</i><div><b>Stay responsible</b><span>Remember conditions<br>coordinate resources and follow-up</span></div><i aria-hidden="true">→</i><div><b>Execute and verify</b><span>Act within authority<br>check real results</span></div><i aria-hidden="true">→</i><div><b>Present at the right time</b><span>Priorities, exceptions, outcomes<br>reflect participation preferences</span></div></div><div class="product-model-ground"><strong>Shared context</strong><span>Facts · goal versions · drafts · authority · receipts</span></div><p class="product-aside">Changes re-enter the loop. Users can revise direction without managing disagreements between Agents.</p></div>

Continuous delegation requires an understandable responsibility boundary: for example, handle ordinary collaboration but ask about price or contracts. **Authority, participation preference and reporting cadence are separate.** Learning preferences cannot silently broaden permission. Reduce total reading, instruction, review, checking and rework rather than placing requests everywhere.

## 5. What is shown and what still needs validation

| Layer | Boundary |
| --- | --- |
| Design baseline | Historical Xiaoyi V3 `2026.11.11.7`; concise requests with complete editable drafts on expansion |
| These screenshots | The same Luma world read-only scenario before integration |
| Implemented mechanisms | Simulated notifications, proposals, body edits, version checks, briefings, receipts and in-place input |
| Still requiring complete acceptance | Live-model loops, persistent responsibility, general coordination, live connectors, system privacy, device and sustained use |

Integration preserves main's default Agent prompt, calls and PAB. UI choice does not change authority. Feishu uses main `phoneApps.feishu`; the renderers do not maintain a second truth. Verify the [historical screenshot provenance](../../../planning/2026-11-11/reference/product-ui/sources.json). [Luma boards](design-history.md) remain separate historical design materials.

Continue with the [design specification](../../design-system/MASTER.md) and [optional UI/shared contracts](../../docs/design/optional-ui-contracts.md).


See [scenarios, evidence and deferred scope](../../docs/design/optional-ui-contracts.md#6-scenarios-evidence-and-deferred-scope) for the limits of the upstream UI evidence.

For local unified-calendar, DeepSeek and rollback compatibility, see the [2026-11-12 synchronization record](../../../planning/2026-11-12/同步主线UI与保留本地功能.md).
