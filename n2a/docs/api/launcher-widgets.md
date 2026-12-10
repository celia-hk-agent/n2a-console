# Launcher widgets and the Xiaoyi home entry

Status: browser implementation, revision `2026.11.11.5`. This is a presentation and existing-data integration, not a native HarmonyOS port or a new Agent capability.

## Reading structure

The home page places a large centered clock above its date, then weather and calendar service cards, followed by the owner's app grid. The four user-configurable hotseat apps sit above the shared Xiaoyi capsule. Page indicators remain quiet above that row. There is no extra square icon plate. The white calendar and blue weather cards distinguish content; glass is retained for the Xiaoyi control. Approved notification layouts are unchanged.

The Clock widget uses `TimeService`, including simulated time jumps and midnight. Calendar reads the existing app store and shows the next ongoing/upcoming event within seven days. All-day, ongoing and tomorrow labels are explicit. Empty or unavailable data is identified rather than inventing events. Weather reads the selected city's cached app bundle and temperature-unit preference; it does not independently fetch forecasts. Unknown temperature stays unknown; a real zero is valid. High/low values come from today's `fxDate`. Previous-day or over-two-hour-old data is marked stale; missing update time is explicit. Widgets open the corresponding existing apps.

The default clock is 4×2; weather and calendar are 2×2. Existing layouts resolve only the two known legacy default WMR IDs to modern weather/calendar views, preserving placement, other widgets, folders and preferences. Custom WMRs retain their renderer. The standalone launcher persists its layout normally; the embedded Studio phone intentionally uses per-document in-memory storage, so a full iframe reload resets its local layout. Compatibility checks inject a saved layout before initialization and verify the original IDs and placements, rather than claiming embedded cross-reload persistence. The picker exposes the modern three and filters those two obsolete defaults. Long-press/remove/add are supported; the nonfunctional resize menu item is removed. Resizing is not implemented.

Xiaoyi resolves the inherited OS default or a missing URL to the current bundled Luma wallpaper; explicit custom images remain first choice, with that bundled image as fallback. The stored launcher preference and Original defaults remain unchanged. [Wallpaper provenance](../../os/launcher/assets/sources.json) and [weather glyph provenance](../../os/assets/weather-icons/README.md) are distinct from [app identity artwork](../../os/assets/app-icons/README.md).

## Same command, another entry

`SystemShell.launcherFooter` is an optional slot passed to `Launcher`. Studio mounts `LauncherComposer` only on an active, unlocked Xiaoyi home page. Original and archived renderers retain their search entry; standalone OS use remains compatible.

The entry reuses `InlineComposer`: tap to edit the same capsule, hold to speak, slide up to cancel, release to submit a final transcript. The keyboard lifts the capsule; the hotseat is hidden while typing. No automatic conversation-page navigation occurs. Feedback and follow-ups stay on the home page; an explicit proposal-detail request opens the existing overview detail. Shared per-run draft, exact request/turn linkage, uncertain-delivery retry, read-only guards and existing approval semantics remain in force. See [the command contract](inline-command.md).

Home is another entry to the existing `overview` interaction context (protocol v1), not a new protocol surface. Its visible-notification set is empty; it never claims hidden notifications are visible. Explicit focus/follow-up context can persist from the same shared conversation. This version does not separately distinguish home from domain-overview provenance. Adding such a distinction requires a versioned capability, not silently sending an unknown enum to an older service.

Read-only reference pages allow typing but do not send to an Agent. Browser speech availability, native authentication, real-device keyboard transitions and recognition quality are not certified by these checks. The UI footer does not broaden agent execution rights.

## Verification and limits

Use actual task replays for visual checks and label synthetic weather/calendar/transport fixtures separately. Check max text, 100°F, two-line event titles, midnight, stale weather, saved layout reload, add/remove, icon containment, keyboard-up entry, per-turn feedback, no new chat page, and historical renderer selection. A card's own scroll bounds alone cannot detect partially clipped child text. Evidence is maintained in the [status ledger](../../../planning/STATUS.md).

## Resident overview and home swipe (2026.11.11.5)

Xiaoyi overview is now mounted as a resident system page. While off-screen, it remains subscribed to the same run snapshot and keeps its reading DOM/scroll position, but is inert and has no active composer or detail layer. Entering does not start a task or create another phone database. The surface and desktop translate horizontally for a page transition; reduced motion removes the transition. Global detail routes still follow the existing surface-navigation lifecycle, and process reload does not restore this volatile page state.

Overview sits to the left of the primary desktop: a **right swipe opens overview**, and a **left swipe returns to home**. This supersedes revision `.4` after the owner corrected the direction. The lock/notification right-swipe entry remains aligned. Desktop left swipe continues to the next App page. Keyboard editing, command controls, active details, vertical scrolling, and non-primary desktop pages do not claim the overview gesture. Page markers are also buttons. The overview header's Home action returns to desktop.

Revision `2026.11.13.2` distinguishes entry sources: desktop entry retains horizontal translation, while notification/lock entry covers the viewport in the same paint instead of playing a desktop entrance that would expose the launcher. Capture the source before closing the shade/simulated unlock; buttons and right swipes share this mechanism. Returning home retains the adjacent-page transition. This simulator navigation does not implement real authentication.

Xiaoyi installs `launcher.resolveWallpaper` to resolve its presentation default without mutating layout, and `launcher.onWallpaperChange` to publish the displayed image before paint. Revision `2026.11.19.1` shares that image/fallback stack with desktop, Overview and its details from every entry, notifications/lock and conversation. Native theme/home-menu changes propagate to every surface. Cover/center geometry and reading scrims are retained. The projection creates no persistent preference and never changes Original or execution authority.

The narrow Work tile shows its conclusion/progress, without a long draft or Allow row. Tapping the card opens Work details, where the same existing proposal can be inspected, edited and allowed. Hiding the preview does not approve, reject, dismiss or remove that proposal; notification and conversation access remain. The existing work-suggestion selection heuristic is unchanged and is not a general domain classifier.

The desktop capsule uses the available padded width directly with border-box sizing and no nested CSS zoom. Its horizontal insets are equal; the mic cannot consume width outside the form. Verify collapsed and keyboard-up states at normal/large text. Overview retains its existing single 390-to-360 canvas scaling.
