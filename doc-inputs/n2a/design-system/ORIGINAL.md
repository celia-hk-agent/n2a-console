# N2A Liquid Glass design system

Preserved mainline visual baseline from `de15e55e` for the default `original` renderer. Its existing behavior remains authoritative for original during optional-Xiaoyi integration. The [optional design specification](MASTER.md) has a separate presentation scope and must not silently replace these defaults.

## Material and hierarchy

Use a shared cool, luminous canvas and translucent surfaces with background blur, saturation, soft elevation, specular top edges and continuous rounded corners. Use regular, legible glass for notification/approval content. Use lighter glass and capsules for navigation, segmented controls, floating tools and command entry. Keep one material boundary around an attached source notification and its Xiaoyi suggestion. A proposal inside a glass card inherits that card's material instead of adding another blurred plate. Keep incoming notifications visible throughout their queued/running Agent turn, including before any suggestion exists. Keep the actual source App notification above every visible pending suggestion that references it, even when the source push was dismissed by the Agent. Displaying this context does not replay its heads-up or change its stored read/dismissed state. Command submission hides the whole group; a fresh required confirmation restores the context and latest suggestion together.

Implementation tokens are in `ui/liquidGlass.css`. The mobile implementation is `phone/mobile/style.css` and `actionBoard.css`; the operator and standalone-service surfaces share `ui/workspaceGlass.css`. Reuse these tokens and components for future work. Update existing styles when replacing a visual treatment.

## Tokens

- Font: native Apple/system stack, with PingFang SC for Chinese; no network font dependency.
- Text: `--lg-ink` for content, `--lg-secondary` for descriptions, `--lg-muted` for metadata. Reading content is normally 15–16 px with 1.6–1.7 line height.
- Accent: system blue `--lg-accent`; primary actions use `--lg-primary`. Amber and red convey actual attention/errors; green conveys actual completion.
- Surfaces: `--lg-surface` for cards, `--lg-control` for raised controls, `--lg-field` for inputs. Highlights use `--lg-line`; separators use `--lg-divider`.
- Corners: 26 px general cards; notification cards and source/suggestion groups use the squarer 16 px `--lg-notification-radius`. Use full capsules for segmented controls/actions and circular 44 px icon controls. Nest corners with consistent insets.
- Elevation: `--lg-shadow` for sheets/cards and `--lg-control-shadow` for controls. Use restrained shadows with a fine white inner highlight.

## Interaction and accessibility

Keep original information hierarchy, user confirmation semantics, source association and compact brief disclosures. Keep the Xiaoyi logo, recommendation, original-text preview and command input. A visual change does not change data, script timing, Agent capabilities or approval behavior.

Primary touch targets are at least 44 px. Preserve visible keyboard focus, IME handling and disabled states. The bottom composer remains above the keyboard. Card commands stay on the current surface and dismiss the source notification only after successful submission; failed submissions retain the draft. When the Agent finishes preparing a revision that requires approval, send a fresh actionable confirmation notification and keep the revision on the Action Board. Ordinary completed outcomes stay quiet. Notification keyboards sit above the shade, and accessory send buttons keep keyboard focus. Maintain navigation gestures and do not attach decorative layers that intercept pointer events.

Use readable foregrounds over a sufficiently tinted material. The shared tokens provide reduced-transparency, increased-contrast and unsupported-backdrop-filter fallbacks. Respect reduced motion. Animate short interactions (about 180–280 ms) with transforms/opacity; keep the background still. Avoid per-frame SVG displacement filters or full-screen animated blur in the browser simulator.

## Review

Keep the preview viewport at the native 360:800 aspect ratio and scale uniformly, with no internal black letterboxing. Keep notification side insets at 12 native pixels. Use a 380 px maximum device width, about 25% larger than the original 305 px preview. The complete device and its controls follow the page layout without an independent phone-preview scroll region. Script events scroll independently beside this sticky panel; launch and reset controls remain adjacent.

Check the actual 360 × 800 phone, both a pending suggestion and a completed state, expanded original text, keyboard-up command entry, long Chinese content, notification/background contrast, and the desktop control panel. Check keyboard focus and reduced-transparency/high-contrast fallbacks. Use actual archived data or clearly identified visual-test fixtures for previews.

## References

- [Apple HIG: Materials](https://developer.apple.com/design/human-interface-guidelines/materials)
- [Apple: Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/)

The browser implementation is a CSS interpretation of the material, using shared gradients, backdrop filters and highlights.

## Agent activity feed

Use a vertical progress timeline with a persistent follow-latest control. Group consecutive operations by their user-facing purpose, such as reading related emails, checking a calendar, or preparing a proposal. Default cards show a neutral action title from tool start, relevant subjects and the recorded status; complete tool calls, model-round labels, arguments, responses and diagnostics are folded inside each step. Keep failures and unconfirmed results visible in the overview. Keep the current step spinning between tool calls, including after a successful response, until a following step begins or the turn ends. Show a completion check only for steps with recorded successful results after that transition; retain failures and missing results without a success check. Respect reduced motion for the spinner. A prepared proposal is distinct from executing its actions. Keep one stable step across live start/result updates, retain every original operation for disclosure, and pause following when users open operation details. Recorded public model explanations and final answers retain their original text and order. Summaries derive from existing records without additional model requests.

## Simulated phone calls

Keep the original dial pad and phone navigation. Use the Phone App /in-call route for a Liquid Glass call page within the native 360 × 800 device, reserving the system bars. Keep audio and transport alive when users navigate to another app. A compact status-bar return control opens the call again; a new call opens it once rather than repeatedly stealing focus. Present number and true connection state first, then an independently scrolling spoken transcript, with a clearly red 44 px hangup target. Label received NPC subtitles as ASR and own Agent text as sent speech. Play the transmitted WAV bytes, never synthesized subtitle text. New live NPC and assistant utterances play automatically in order, without a play/replay toggle. Call history uses the same service facts as Agent tools and the call page.

## Native phone and world actors

Calls use the existing phone app and dialpad. The task's routes select human or NPC destinations. Credentials and target authorization are infrastructure configuration. Scenario selection uses the existing Studio task list and launch flow. The phone displays actual connection state, incoming Answer/Hangup controls, participant/assistant utterances, and interim ASR until final speech arrives. Keep the red hangup control available. NPC audio is queued automatically by the persistent parent document. The phone shows local recognition, reply generation, synthesis, speaking/listening or waiting; remote processing appears as waiting. Call headers and footers omit simulation and automatic-playback labels. Human-call audio plays through the remote phone.
