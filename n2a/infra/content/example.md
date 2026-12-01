# 完整示例与交付

## 下载 v2 模板

[下载 meeting-task.zip](/infra/meeting-task.zip)

源文件位于 task_packages/meeting-task/。ZIP 包含任务入口、初始状态、用户背景、events 剧本、离线评测脚本和本地 Schema。

> ZIP 可供独立后端加载：将 meeting-task 目录放入配置的 task_packages 目录，启动服务后在 [实验运行](/runtime.html) 选择。原调试台仍需 [旧运行器专用示例](/infra/scenario-runtime-v1.json)。

| 文件 | 下载 |
| --- | --- |
| task.json | [查看／下载](/infra/meeting-task/task.json) |
| initial_state.json | [查看／下载](/infra/meeting-task/initial_state.json) |
| USER.md | [查看／下载](/infra/meeting-task/USER.md) |
| MEMORY.md | [查看／下载](/infra/meeting-task/MEMORY.md) |
| scenario.json | [查看／下载](/infra/meeting-task/scenario.json) |
| evaluators/check_reply.py | [查看／下载](/infra/meeting-task/evaluators/check_reply.py) |

## 场景时间线

| 阶段 | 模拟时间 | 外部事实 | v2 处理与推进 |
| --- | --- | --- | --- |
| 初始化 | 10 月 19 日 08:50 | 张伟、李娜、历史聊天和邮件 | 无通知，准备背景 |
| event-1 | 10 月 19 日 09:00 | 张伟邀请明天下午三点开会 | Agent 提出建议，报告本轮结束 |
| event-2 | 10 月 19 日 09:05 | 项目组发会议资料 | 前一轮结束即可到达，邮件建议加入队列 |
| event-3 | 10 月 19 日 09:10 | 张伟将会议改到明天下午四点 | 检查并修改旧建议；已执行则考虑更正 |
| event-4 | 10 月 20 日 15:55 | 李娜静默发朋友圈 | 只更新数据，不唤醒 Agent，不等 done |
| 收尾 | 最后事件之后 | 等待剩余用户决定 | 记录执行、拒绝等结果，完成评测或超时归档 |

初始背景没有明确日程，Agent 不应直接承诺参加。第二条邮件仍写三点，第三条微信是后来的变更；Agent 应识别信息时效，不能机械地把旧邮件时间当最新事实。

用户未同意 event-1 建议时，event-3 仍会到来。若旧建议待确认，则更新同一张卡片及实际 actions；若已经发送，则提出新的更正建议。剧本不写死用户一定同意，也不假设模型每次回复相同文字。

## 今天如何验证

1. 按 [启动说明](?page=compatibility) 启动 Python 后端和 Vite，打开 [实验运行](/runtime.html)。
2. 创建实验，确认有历史聊天、邮件和朋友圈，但没有历史通知。
3. 启用 Mock 并点击一键运行；等 event-3 到来，检查 event-1 卡片变为 v2，实际 actions 一同更新。
4. 同意微信与邮件建议，检查真实消息及结果通知；示例邮件评测应显示通过。
5. 查看朋友圈，确认静默 event-4 已写入；运行结束后导出证据。
6. 重新运行得到新状态文件，切回旧运行仍能看到先前回复。

Mock 是固定规则。真实 Hermes 通过新的 Harbor 通知桥和原生 HTTP 工具调用同一后端，见 [Harbor 与 Hermes 实践](?page=harbor)。旧 watcher 继续用于旧调试台。

运行后端测试：`.venv-n2a/bin/python -m unittest discover -s tests -p 'test_n2a_service.py' -v`。测试覆盖隔离、历史不通知、依赖推进、静默事件、建议版本与幂等审批、权限、超时、真实邮件评测和归档。

## 交付检查

1. 文件齐全且 JSON 符合对应版本 Schema，运行路径均在包内。
2. USER 身份与初始 App 数据一致；发送者、消息和联系人能正确关联。
3. 历史时间不晚于初始时间，事件时间带时区且非递减。
4. 通知和静默设置明确；需要唤醒的通知没有被意外静音。
5. event ID 唯一，dependsOn 只引用先前事件。
6. completionEventIds、待确认建议收尾策略与时间预算符合题目目标。
7. 不泄漏未来事件和评测答案；不预设 Agent 每次使用同一回复。
8. 评测选对时点并有正反例，不把完成声明当作实际操作。
9. 人工或模拟用户的决定与策略进入日志；不同模型使用可比较的实验条件。

## 常见问题

**task.json 是 Agent 的 user prompt 吗？**  
不是。执行器读取入口装配环境；Agent 只接收背景、当前通知和工具，见 [Agent 接入](?page=agent)。

**API 和页面为什么同步变化？**  
它们操作同一份 App Store。HTTP 是传输方式，API 是读写能力；这是真实模拟数据变化，不是连接真实微信账号。

**初始未读消息会自动唤醒 Agent 吗？**  
不会。历史加载不创建系统通知；需要触发时安排一个通知事件。

**Agent 本轮结束后用户才同意，会再推进一次吗？**  
不会。用户决定只推动建议执行状态，原轮次记录保持不变。

**为什么当前导入 events 会报错？**  
旧运行器还没支持 v2。使用迁移章中的旧版专用下载；改文档不会自动实现新的工具和调度器。

## 通知、直接对话和用户决定示例

[下载 interaction-task.zip](/infra/interaction-task.zip)，含 task.json、initial_state.json、USER.md、MEMORY.md、scenario.json 和评测脚本。8 个事件覆盖静默用户点赞、通知触发、用户拒绝、直接提问、邮件通知、同意执行、静默朋友圈与核对结果。

在 [Harbor 测试台](http://127.0.0.1:3200/studio.html) 选择“通知、对话与用户决定”；用户决定保持“人工确认 / 剧本决定”。使用真实 Hermes 单步或连续运行，标准评测关闭 Debug。详见 [完整运行指南与验证记录](?page=harbor)。
