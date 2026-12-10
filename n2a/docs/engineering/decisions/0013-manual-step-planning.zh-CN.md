# ADR 0013：手动单步——演示时间冻结，「执行下一个」时规划

日期：2026-11-19。状态：已接受，同日四次修订（手动 demo 单步不再使用决策点；跳时间前手机先显示规划改了什么；看不见的事件随下一条可见投递一起投递；剧本人物的新消息也算规划理由、规划器兑现人物的承诺，见下面的「修订」各节）；应用户要求由交付规划者决定；已在 `feat/dynamic-demo-script` 本地实现；未发布、未部署。第一版已在 2026-11-19 的真实 Studio 运行里试过，三次修订尚未试过。职责：Runtime / Studio。只针对手动单步修订 [ADR 0015](0015-dynamic-demo-script.md)；连续运行仍按 ADR 0015。

## 背景

用户在 Studio 里手动推进动态剧本演示，只点「执行下一个」（`scenario.next`），从不点「连续运行」（`scenario.start`）。2026-11-19 那次运行（`studio-6dc5357ea133`，`startMode: manual`，`clockMode: realtime`）里，两次点击之间手机时间和实时来源一直在走，因为实时时钟本来就随真实时间走。demo 时钟是冻结的，但在它下面点一次并不能做完一步：换场景只开始过场，要再点一次才投递；30 分钟内的跳转等 3 秒、没有过场；待处理的建议还会挡住点击（ADR 0015 的等主人）。EventScheduleAgent 在决策点一解决就规划，与操作员无关，规划可能在主人处理到一半时生效，下一次投递也不一定等它。

用户的要求：点之前时间不动；每次点击让时钟前进时都显示过了多久、现在几点；操作员点击且主人自上次规划以来和小艺有过交互时才规划，投递的事件要反映这次规划。

## 决定

- **时钟。** 手动推进演示用 demo 时钟 + 单步试玩。实时时钟不变（别的任务需要它一直走）；Studio 把两个选项写成「实时（时间一直走）」和「演示（点一步走一步）」，说明区别，剧本任务仍默认 demo。Studio 不把「实时」悄悄换成 demo，因为实时是另一种合法的实验设置。
- **点一次就做完一步。** `scenario.next` 记一个手动单步（`state.script.step`，非剧本的 demo 运行记在 `state.clock.step`），由 `tick()` 接着做完规划、过场和短暂等待，直到投递一次。小艺有排队或运行中的轮次、有待发送的用户输入或模拟用户等待、有打开的决策点、或已经没有可投递的内容时，点击被拒绝并返回原因，不排队。单步未完成时再点只返回它在等什么。
- **过场。** demo 时钟下，手动单步只要向前跳 ≥1 分钟模拟时间就显示过场（`transition_ms`），不分同场景；不到 1 分钟直接投递。点击是操作员的明确决定，所以不等主人处理建议（清掉 `ownerWait`，建议仍保留）。
- **手动单步的规划触发。** 投递前，若自上次规划开始以来主人和小艺有过交互——给小艺发了消息（`user.message.submit`，`source: "manual"` 的轮次，包括针对某条建议或通知说的话），或批准/拒绝了小艺的建议（批准小艺起草的回复，就是主人在那个聊天里回了话）——或者单步期间有决策点被解决，就先规划。绕过小艺直接发的消息、剧本里的用户消息、NPC 回复和跟进都不算。基线在任何一次规划开始运行时更新。没有理由就直接投递。规划器输入里用一句白话 `decision.meaning` 说明这次没有问题的规划；system prompt、工具、限制、claim/submit 协议、规划凭证的权限和整份再校验的原子提交都不变。
- **规划完成后才投递。** 单步等规划生效或失败（模型错误、校验不过、90 秒、105 秒规则）；失败就按原剧本投递。demo 时钟下规划期间手机盖着「正在安排剧情…」和当前时间，之后用正常过场显示实际的跳转。
- **连续运行不变。** `auto` 打开时决策点解决后立即规划，与原来一样。单步期间解决的问题推迟到下一次点击（审计 `deferred: "step"`）；切到「连续运行」会立即规划。
- **剧本 NPC 回复** 在 demo 时钟下仍然每条前进 2 分钟模拟时间，NPC 一回复就投递。这是两次点击之间时钟唯一的变化，没有过场；它跟随主人的动作，而不是真实时间。

## 修订（2026-11-19）：手动 demo 单步不使用决策点

状态：已接受（用户在真实运行 `studio-c6df7a28b097` 中提出；已在本地实现，只有确定性测试）。

背景：用户用 demo 时钟、手动单步玩 demo-wang-meeting 时仍然遇到决策点：「决策点」卡片带「剩余」倒计时、「超时（分钟）」输入框和「当作没回复」，有问题打开时点击被拒绝。为了继续玩，他们只好把超时调到 20 分钟（`script.await.configure`）。问题、按真实时间计的超时和 5 分钟的等主人都是连续运行的概念；手动单步的触发条件已经完整定义为「点了执行下一个，且主人自上次规划以来和小艺有过交互」。

决定（只适用于 demo 时钟 + 手动单步，即 `clockMode: demo` 且 `auto` 关闭）：

- **没有决策点。** 投递的事件带 `await` 也不打开问题：没有 `script.await.opened`、没有超时、不会因 `{waiting: "decision"}` 拒绝点击、没有推迟的解决记录。作者写的 `await` 和对应 schema 保留；切到「连续运行」后对那之后投递的事件照常生效。此模式下 Studio 不显示决策点卡片、倒计时、超时输入框、「当作没回复」，时间线也不标「决策点」。
- **遗留的问题。** 连续运行时打开的问题，在操作员点「执行下一个」或暂停时丢弃（审计 `script.await.dropped`，带 `eventId`、`status`、`resolution`、`by: "step" | "pause"`），不算规划理由。已解决且规划已经请求的问题留给那次规划，照旧记录。再切回「连续运行」只对之后投递的事件打开问题，每个问题从打开时起算完整的超时。
- **不等主人。** 点击和 `scenario.pause` 都清掉 `ownerWait`；只有连续运行会产生它。
- **规划触发** 只看上面的交互规则（自上次规划开始以来主人给小艺发的消息、处理过的建议）；点击触发的规划 `trigger: "step"`。规划器输入不再依赖问题：`decision` 保留 `meaning`，新增 `interactions`——每条主人对小艺说的话及小艺的最终回复，每条处理过的建议及其摘要、推荐、决定、所选方案、状态和执行结果。system prompt 改了两句，说明这第二种调用原因和 `interactions` 字段；做法、边界、工具和限制都不变。
- 连续运行、实时和 event 时钟（包括实时时钟下的手动单步，问题打开时仍拒绝点击）以及非剧本任务都不变。

考虑过的方案：点击时把打开的问题按没回复解决（`by: "step"`），保留不带倒计时的卡片——用户否决，因为触发条件已是点击加交互，问题本身不再起作用；只在手动单步时暂停超时——同样理由否决。

## 修订二（2026-11-19）：跳时间前先给看规划改了什么

状态：已接受（交付规划者应用户要求的设计；已在本地实现，只有确定性测试和静态夹具截图，没有在真实运行里试过）。

背景：手动单步的规划结束后，「正在安排剧情…」直接换成跳时间的过场，看演示的人不知道 EventScheduleAgent 改了什么；只有操作员侧栏里一行「剧情已更新 · 摘要」。

决定，只针对 demo 时钟下做了规划的手动单步（`step.planId`）：

- **查看阶段。** 规划生效或失败之后、单步的跳时间过场之前，单步设置 `transition = {kind: "review", planId, planStatus, changeCount, eventId: null, fromSimAt: 现在, toSimAt: 现在, startedAt, durationMs}`，等 `durationMs`（返回 `{waiting: "review"}`，审计 `scenario.step.review`），然后把单步标为 `reviewed`，照原来的流程继续。Studio 手机遮罩显示「剧情已调整」卡片（规划器的 `summary` 加每个改动事件一行）；没改时显示「剧情无需调整」加摘要；失败时显示「按原剧本继续」加原因。
- **改动清单。** 提交时 Runtime 根据草稿和提交前的剧本算出 `plans[].changes`（`script.plan_changes`）：每个被改过的事件一条净变化 `{op: add/update/remove, id, kind, who, reason, before, after}`（作者格式，`who` 是显示名），同一次规划里先加后删、改回原样的不列；按事件时间排序。规划记录同时带 `simAt`。`script.plan.applied` 审计带同样的 `changes`。Studio 用纯函数生成文字，并在剧本面板的「剧情调整记录」里复用；没有 `changes` 的旧规划按 `ops` 显示。
- **时长。** 剧本 pacing 的 `plan_review_ms`（默认 6000），超过 3 条时每条多 1.5 秒，最多多 9 秒。
- **开关。** 剧本 pacing 的 `show_plan_changes`（布尔，默认 `true`）。设为 `false` 跳过查看阶段（给客人演示不剧透）：遮罩直接换成过场。这是随运行冻结的任务包配置；没有选 Studio 操作员设置，因为 Runtime 需要知道它才能跳过等待，而且选择会随运行记录下来。
- **tick 与清除。** 查看阶段只等时间，`tick()` 走无锁快速路径。小艺新开轮次不撤；`scenario.pause`、`scenario.start` 和回滚连同单步一起清掉。
- **不变。** 连续运行（没有这张卡片）、规划器的输入、system prompt、工具、限制、领取/提交协议和规划令牌范围。

备选方案：在 Studio 里用 `meta.changes` 和 `removed` 推出改动（数据够，但后续规划再改同一事件后，单次规划的净变化难以还原；选了服务端记录）；只在 Studio 里加开关（跳不过 Runtime 的等待，也不随运行记录）。

## 修订三（2026-11-19）：看不见的事件随下一条可见投递一起投递

状态：已接受（应用户要求由交付规划者设计；已在 `demo-silent-events-no-click` 本地实现，只有确定性测试，未在真实运行里试过）。

背景：手动单步跑 demo-wang-meeting 时，`S04_wang_knows_new_time` 和 `S04_zhaomin_sent_notice`（`send: false` 的 npc 事件）各占一次点击，手机上什么都没有；静默的 S04 邮件也一样。

决定，只针对剧本任务 + demo 时钟 + 手动单步（`auto` 关闭）：

- **看不见的事件。** 静默的微信、短信、邮件（`mode: "silence"`，作者写 `silent: true`），以及剧本 NPC 的私人笔记（`send: false` 的 npc 事件）。静默投递会进 App，但没有通知、也不触发小艺轮次，什么都不会弹出来；按点击算看不见，但仍在自己的时间落进数据。会发消息的 npc 事件（即使静默）按可见算：它的回复之后单独投递。
- **合并。** 下一条待投递事件看不见时，这次点击把它和后面连续的看不见事件（按剧本顺序，遇到第一条可见事件、第一条到期不早于最早实时来源的事件或列表末尾就停）和下一次可见投递（可见的剧本事件，或不晚于它到期的实时来源）一起投递。它们都必须不晚于那条事件到期；否则，或候选事件带 `dependsOn`、`delayAfterMs`、`advanceWhen` 时，不合并，按原来一次一条。
- **顺序和记录。** 点击该规划时先规划，再显示查看阶段（修订二），再用一次过场宣布可见投递的时间；之前什么都不落地。之后每条看不见的事件按顺序走正常投递路径，在自己的时间生效（回执、NPC 笔记、审计、回滚点、快照），最后投递可见的那一条。`scenario.step.ended.eventIds` 列出本次点击的全部事件，点击结果带 `receipts`。可见投递是 NPC 回复还没准备好的实时来源时，先等待，不落地任何一条。
- **末尾。** 只剩看不见的事件时，一次点击全部投递，之后照常结束。
- **不变。** 连续运行、实时和 event 时钟、非剧本任务、查看阶段和规划器。

备选方案：静默投递按可见算（不采用：手机上什么都没变，主人只有打开 App 才看得到）；点击时跳过看不见的事件、以后再补（不采用：笔记和数据必须在可见事件之前、按自己的时间存在，回执和回滚点必须逐条保留）。

## 修订四（2026-11-19）：人物的新消息也算规划理由，规划器兑现人物的承诺

状态：已接受（明确状态；与修订二、修订三整合为 等人物写完 → 规划 → 显示改动 → 跳时间 → 批量投递；用户在真实运行 `studio-3cb9c2c15266` 之后提出；已在本地分支 `planner-npc-promises` 实现，基于 `feat/dynamic-demo-script`；只有确定性测试和对真实外部规划进程的离线重放，还没有真实 Studio 运行）。

背景：周一 09:06 NPC 李航在微信回复「预算表数据我下午 2 点前更新到共享盘」，操作员在同一模拟分钟点了「执行下一个」。这次点击做了规划（主人批准过两条建议）；NPC 回复在规划开始前已经投递，规划器的 `record` 里有它。规划器（`claude-sonnet-5-5`、effort low）没有改动，时钟跳到 16:30 的跟进，李航再也没有消息。system prompt 问了人物说过要做的事有没有兑现，但没有要求把它排进剧本。另外，主人没有和小艺交互时，人物许下的承诺根本没有机会被规划，因为只有主人和小艺的交互才算理由。

决定：

- **理由。** 自上次规划开始以来，剧本人物通过 NPC 模型给主人写过消息（`people` 里人物完成的 NPC 任务：回复，以及发出消息的 `npc` 事件），点「执行下一个」时就算规划理由：`{type: "npc_message", jobId, npcId}`。作者写死原文的 `wechat`/`sms`/`email` 事件本来就在剧本里，不算。基线新增 `interactionBaseline.npcMessages`；本修订之前写下的基线没有这一项，已有的 NPC 消息按已经看过处理，正在进行的实验不会补规划。
- **先后顺序。** 点击时剧本人物的 NPC 任务还在排队或进行中（包括 tick 还没看到的主人消息的回复，点击会先把它排上），这一步先不决定：等待（`{waiting: "npc"}`，`step.settling: true`），消息写完或任务失败后再计算理由，并记审计 `scenario.step.settled {stepId, planId, reasons}`。请求了规划时仍要等世界安静，所以消息一定在规划输入里。和修订二、修订三合起来，一步的顺序是：等人物写完 → 规划 → 显示改动 → 跳时间 → 批量投递。
- **输入。** `decision.interactions` 对每条 `npc_message` 理由增加 `{type: "人物发来消息", time, who, name, channel, content}`（同一条消息仍在 `record` 里），`meaning` 按理由说明有哪几类新情况。`calendar[].startAt/endAt` 现在是本地时间；原来日历存的是 `startTs`/`endTs`，这两项总是 null。
- **Prompt。** 做法里加一条通用步骤（「兑现承诺」）：record 里人物亲口说过要在某个时间前做完或答复的事，时间在 now 之后、不晚于剧本最后一条事件，剧本里还没有事件覆盖，就在承诺时间或之前加一条这个人的 `npc` 事件，instruction 让他按人设说明结果（做完了，或只做完一部分、为什么）；已有事件覆盖、已兑现、已取消或不再需要就不加；不从别人的话或推测里推出承诺。背景和输入说明各补了新理由。工具、上限、领取/交回协议、校验和规划令牌范围都不变。

考虑过的方案：在 Runtime 里确定性地抽取承诺——否决，承诺是自由文本，规划器本来就读记录；每次点击都规划——和之前一样否决（花费和等待）；作者写的剧本消息也算——否决，剧本本来就知道它们，大多数剧本消息之后都会多一次规划。

影响：任何 NPC 消息之后的点击都会规划（外部 Claude 规划进程约 4–12 秒），包括规划器自己加的 `npc` 事件之后，因为汇报里可能有新的承诺。NPC 模型慢时，点击要等它写完。证据：用那次点击冻结的输入加上新字段，对真实外部规划进程重放，9 次里 8 次在 13:50、13:55 或 14:00 加了李航的 `npc` 事件，1 次没加（变基到赵敏邮件改动之前 6 次中 5 次，之后 3 次全中）；两种没有承诺的对照（李航只说收到；李航只答应把数据带到会上）各跑 2 次，都没有加事件；旧 prompt 配新输入 3 次都没加。

## 备选方案

- **剧本任务把「实时」换成 demo：** 否决；实时是别的实验的合法时钟，记录的 `clockMode` 必须名副其实。
- **小艺处理中时把点击排队：** 暂不采用；这时按钮本来就是灰的，排队的点击会在操作员没选的时刻投递。
- **每次点击都规划：** 否决；多数点击之前主人没有做决定，每次规划要等 5–90 秒并花模型费用。
- **手动模式下仍在决策点解决时规划：** 否决；会在主人还在操作时规划，要么规划两次，要么投递按旧记录规划出的事件。
- **手动点击也等待待处理的建议（ADR 0015 的等主人）：** 对点击否决；点击的操作员已经决定继续。连续运行保留这个等待。

## 影响

- 手动单步和连续运行的规划时机不同；比较时看 `script.plans`（`trigger`、`reasons`）和审计（`scenario.step`、`scenario.step.ended`、带 `deferred` 的 `script.await.resolved`）。
- 单步进行中，过场期间的 tick 走写事务（连续运行的节奏本来就这样）；规划等待本身走无锁快速路径。
- 回滚清掉未完成的单步；`scenario.pause` 撤销它（已开始的规划照常完成）。
- 事件或实时时钟上的普通剧本任务仍然每次点击投递一条，原有等待不变。

## 受影响的契约与验证

[N2A 服务 API](../../api/n2a-service.md#manual-steps-scenarionext-2026-11-19)、中文 [Harbor 手册](../../../infra/content/harbor.md)、[实施记录](../../../../planning/2026-11-17/动态剧本实施记录.md)。修订由 `ManualStepTests`（`test_manual_demo_steps_ignore_decision_points`、`test_question_left_open_by_continuous_delivery_is_dropped_by_a_click`、`test_pause_drops_the_question_and_the_owner_wait`、`test_plan_only_after_owner_interacts_with_xiaoyi`）、`ManualStepCompatibilityTests.test_realtime_clock_manual_steps_keep_decision_points` 和 Studio 时间线测试覆盖。只有确定性测试（打桩或离线规划器：`tests/test_n2a_dynamic_script.py` 的 `ManualStepTests`、`tests/studioDynamicScript.test.ts`）；规划遮罩在浏览器里的样子、真实小艺加外部规划进程的 Studio 运行都还没验证。

修订三由 `ManualStepTests` 覆盖（`test_one_click_delivers_silent_events_with_the_next_visible_event`、`test_a_short_jump_returns_every_receipt_of_the_click`、`test_silent_messages_land_in_order_and_notified_ones_keep_their_own_click`、`test_trailing_silent_events_take_one_click_and_complete_the_scenario`、`test_rollback_points_stay_per_silent_event`，以及覆盖 规划 → 查看 → 过场 → 合并投递 的 `test_plan_only_after_owner_interacts_with_xiaoyi`）；没有浏览器或真实运行验证。

修订二由 `tests/test_n2a_dynamic_script.py` 的 `PlanReviewTests`（含不进写事务的检查）和 `tests/studioPlanReview.test.ts` 覆盖，只在单独构建的静态夹具截图里看过。

修订四由 `ManualStepTests`（`test_new_npc_message_is_a_reason_and_the_planner_sees_the_promise`、`test_click_while_an_npc_is_writing_waits_for_the_message_then_plans`、`test_npc_writing_that_fails_delivers_without_planning`、`test_baseline_from_before_the_amendment_does_not_replay_old_npc_messages`、`test_npc_message_lookup_covers_email_and_sms`、`test_planner_calendar_carries_event_times`）覆盖，另用 `studio-3cb9c2c15266` 冻结的规划输入对真实外部规划进程做了离线重放（本地，未入库）；还没有带这个改动的真实 Studio 运行。

整合修订（2026-11-20）：跳过的 proposal 决定纳入同一个待完成单步；它们自身的延迟不会在过场后的 tick 重新生效。等待期间保留有序 `skippedEvents`，结束审计 `scenario.step.ended.eventIds` 包含跳过项及实际投递事件。人工决定本身不推进剧本；输入、Agent、依赖和来源调度门槛均保留。
