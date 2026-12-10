# 工程决策记录

改变跨组件职责归属、权限、持久化、兼容性或评测语义时，应创建 ADR。常规样式调整和缺陷修复使用变更说明。`accepted` 表示批准该决策，不表示实现已通过验证。

| ID | 状态 | 决策 |
| --- | --- | --- |
| [0001](0001-document-and-evidence-lifecycle.md) | accepted | 正式文档、当前状态、不可改写的历史语境，以及单独进行版本管理的证据 |
| [0002](0002-source-linked-briefings.md) | accepted | 带来源关联的简报与执行权限、回执保持区分 |

新记录应说明日期、状态（`proposed`、`accepted`、`superseded`、`rejected`）、背景、备选方案、决策、后果、受影响契约和验证。后继记录链接到前一记录，两者都应保留。[个人中心 RFC](../../api/personal-center-evolution.md) 和 [Celia v2 审计](../../../../planning/2026-11-06/Luma到Celia体验审计与重构方案.md)中的产品架构仍为提案，不会因这项流程决策而被追溯认定为已采纳。
- [0003 — 只读领取恢复](0003-readonly-claim-recovery.md)：恢复有关联标识且已提交的领取结果，不重复写操作；当前有效，已有故障注入证据，真实运行跟进仍待完成。
- [0004 — 固定数据观察与小艺 V3](0004-fixture-observations-and-xiaoyi-v3.md)：新增观察／新闻／投资组合与模拟飞书输入继续使用固定测试数据，执行仍受审批约束；V3 已在普通选择器提供，完整产品验收仍待完成。
- [0005 — 原地指令](0005-in-place-command-context.md)：UI 观察和回复处置状态与执行权限分开；保留精确送达身份和未解决的交互。

- [0006 — 可见批量审批](0006-visible-batch-approval.md)：将“此刻”审批绑定到已审阅版本与草稿，披露隐藏／复杂范围，部分失败时停止，不扩大 Runtime 权限。
- [0007 — 短动作请求](0007-action-request-approvals.md)：紧凑呈现动作意图，完整可改稿按需展开；请求绑定提案版本，并保留批量范围与失败保障。

- [0008: 手机 UI 与主线兼容](0008-mobile-ui-mainline-compatibility.md)：本地合并候选的兼容边界；发布取舍另行记录于审核清单。

- [0009: Optional UI and native Feishu state](0009-optional-ui-native-state.md): accepted for latest-main synchronization, native state ownership and local feature preservation.

- [0010 — 手机实时走时](0010-live-phone-clock.md)：将持续流动的手机时间与手动准入的剧本事件分开，保留事件时间对齐和证据冻结。
- [0011：跟进登记与运行生命周期](0011-followup-registration-lifetime.md)：允许登记剧本结束后的未来跟进，保留实验生命周期与原投递规则。
- [0012：无操作与剧本决定](0012-inactive-user-decisions.md)：保留无人处理的建议；人工决定后跳过重复剧本事件，保留投递回执而不增加 Agent 输入。
- [0013：手动单步与「执行下一个」时规划](0013-manual-step-planning.md)：demo 时钟下点一次 `scenario.next` 就做完一步（规划、过场、投递），两次点击之间时间不动；向前跳 ≥1 分钟都有过场；主人自上次规划以来和小艺有过交互、NPC 发来新消息或有问题被解决时，EventScheduleAgent 才在点击时规划；连续运行仍按 ADR 0015。验证及尚未覆盖的模型／设备范围见[状态台账](../../../../planning/STATUS.md)。
- [0014：排队输入合并成一轮](0014-merge-queued-inputs.md)：领取时，排在领到的输入后面的通知类输入按到达顺序并入同一轮（`inputs`，被并入的轮次为 `merged`）；主人消息从不合并；每个事件仍各自评测和保存快照；默认关闭，仅新动态剧本 demo 显式开启。验证及尚未覆盖的模型／设备范围见[状态台账](../../../../planning/STATUS.md)。
- [0015：动态剧本](0015-dynamic-demo-script.md)：YAML 作者格式编译为 scenario v2；剩余时间线以 `state.script` 为准；决策点打开时暂停投递；EventScheduleAgent 只能经再次校验的整体提交修改未发生的事件；新增 demo 时钟。整合验证、模型证据和交付范围见[状态台账](../../../../planning/STATUS.md)。
