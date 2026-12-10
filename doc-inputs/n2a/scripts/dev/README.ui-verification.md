# UI 整合验证

原版与小艺读取同一套 Runtime 状态。此目录的验证分为两层，结果应分别报告：真实 Runtime 上的确定性剧本回放，以及浏览器模拟桥上的交互检查。两者都不调用真实模型、外部账号或电话服务。

## 1. 生成五个剧本回放

在隔离工作目录的 `n2a/` 下运行：

```sh
python -m unittest discover -s tests -p 'test_n2a_luma*.py'
python -m unittest discover -s tests -p 'test_n2a_interaction_replay.py'
python scripts/dev/build_ui_replays.py --task all
```

| 任务 | 主要验收点 |
| --- | --- |
| `meeting-task` | 同一邀请改期、两项独立提案、用户修改正文、批准后发送 |
| `interaction-task` | 静默操作不唤醒、拒绝停止、直接回答、批准与发送核对不重复 |
| `japan-flight-hotel-task` | 机酒联动、回执、跨日跟进；此任务为直接执行模式，没有人为添加批准卡 |
| `luma-day-task` | 工作／生活冲突、改主意、手动日历修改、跨轮连续性 |
| `luma-world-task` | 飞书单一 App 状态、微信、邮件、观察快照及领域简报 |

输出位置为 `public/ui-replays/`。每个 JSON 标注 `deterministic-runtime-replay`，包含阶段、只读状态和 `inputSha256`。它只公开许可的业务字段，不公开剧本未来事件、评测器或访问密钥。参考驱动器只在测试侧，不进入 Agent 提示。

## 2. 验证已构建的独立站点

先按整合方案启动独立站点，再明确传入其源地址。脚本不自行启动或选择已有服务；下面的 9370 仅为隔离站点示例，不表示本机目前有该服务：

```sh
N2A_UI_URL=http://127.0.0.1:9370 node scripts/dev/verify_studio_entry.mjs
N2A_UI_URL=http://127.0.0.1:9370 node scripts/dev/verify_ui_integration.mjs
N2A_UI_URL=http://127.0.0.1:9370 node scripts/dev/verify_action_requests.mjs
N2A_UI_URL=http://127.0.0.1:9370 node scripts/dev/verify_now_bulk.mjs
N2A_UI_URL=http://127.0.0.1:9370 node scripts/dev/verify_inline_commands.mjs
N2A_UI_URL=http://127.0.0.1:9370 node scripts/dev/verify_decision_clarity.mjs
N2A_UI_URL=http://127.0.0.1:9370 node scripts/dev/verify_ui_switch_safety.mjs
N2A_UI_URL=http://127.0.0.1:9370 node scripts/dev/verify_ui_freshness.mjs
```

可设置 `N2A_UI_EVIDENCE_DIR` 指向新的证据目录；每个脚本使用独立目录避免覆盖。Chrome 路径通过 `N2A_CHROME_PATH` 覆盖。输出记录目标站点、源码提交与 UI 注册版本，**源码身份不等于目标站点已部署身份**；PR 还必须记录构建产物及服务来源。

- **真实 Studio 入口**：未带参数时保留原版和停车任务；选择小艺及切回时保留同一 iframe 和预览状态；未知／历史 UI 参数回退原版，全程不创建任务或业务写入。
- **双 UI 矩阵**：原版默认入口，2 UI × 5 剧本，桌面／总览／聊天／通知／锁屏，展开详情、无通知与结果状态；切换保留同一 iframe、runId、源状态和只读权限。
- **动作请求**：单行意图、长正文展开、接收人不匹配、修改后的重新核对、大字号。
- **允许全部**：冻结可见集合、精确版本、失败／版本变化停止、期间新到事项不被批量执行、只读禁用。
- **原位输入**：锁屏输入、IME、多轮关联、未知送达重试、模拟语音状态。没有真实麦克风或模型调用。
- **决策清晰度**：事务与对象、短动作请求、完整正文仅在展开处出现，用户编辑准确提交。
- **异步切换安全**：延迟加载期间保留原版草稿；模拟用户正在可视键入时拒绝换界面且仅发送一次；请求进行中及回执未知时不切换，精确回执到达后可再次选择。该脚本约需 30 秒，包含真实的 22 秒客户端超时等待；可传 `slow-draft`、`scripted-typing` 或 `slow-pending` 单独复验。父桥完全合成，不触发真实 Runtime。
- **当前与历史**：会议已执行后不再显示失效的待确认结论；Luma 的观察快照过期后，首屏提供历史入口，详情保留原图表、观察时间与历史标签。过期案例只推进测试副本的模拟时钟，不能作为真实行情或扫描证据。

上述两项新增脚本会对服务实际提供的 `/mobile.html` 入口脚本记录路径、SHA-256 和字节数，帮助区分源码与构建；不保存可能包含语音凭据的 HTML。结果 JSON 仅保留检查名称、计数、错误和构建身份，不保存指令正文、请求 ID、账号或密钥；截图保留在本地证据目录。提交证据时仅提升经审核的小型摘要，禁止复制整个运行目录。

模拟桥只记录请求与回传状态，不能证明 Runtime 实际执行成功。运行层变更需另跑对应 Runtime、Agent 适配器和主线通话／PAB 回归；真实模型、真实设备与长期体验分别列出证据。未执行的项目写“未验证”，不能引用历史通过数代替。


## 单次推进与统一壁纸（2026-11-19）

对指定的独立构建执行 `N2A_UI_URL=... node scripts/dev/verify_overview_entry.mjs`，核对小艺新版默认图、各入口／详情／小艺会话以及原生菜单换图后的全界面同步，并保留逐帧覆盖检查。`N2A_UI_URL=... node scripts/dev/verify_step_skip.mjs` 使用真实 Studio 按钮与拦截的旧 Runtime 回执，验证一次点击连续处理 skipped／delay／下一事件；全部写请求被拦截，不启动真实实验或模型。后端跳过链、依赖和延迟由 `test_n2a_events.py` 单独验证。
