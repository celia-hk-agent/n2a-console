# 初始化与运行流程

独立后端入口是 `python -m n2a_service`。它在服务端校验任务、初始化状态文件、调度 events、执行获批操作和评测；网页只是观察和控制界面，关闭网页不会停止后端。

## 初始化脚本的执行顺序

1. 读取任务目录下的 task.json、initial_state.json、scenario.json、USER.md、MEMORY.md，以及配置的评测脚本。
2. 校验三个 JSON Schema，检查包内文件路径、联系人引用、历史时间、事件顺序、依赖与评测 event ID。失败则不创建运行状态文件。
3. 生成新的 runId，在临时运行目录中复制这些输入并保存 SHA-256 哈希。
4. 将历史 at 转换成 timestamp，整理联系人、聊天、朋友圈和邮件，补充受支持字段的默认值。
5. 创建 JSON 状态文件，把初始状态和私有运行配置写入事务。初始化不调用 receive/send，不生成通知。
6. 冻结初始模拟时间，复制本次运行的 USER.md 和 MEMORY.md，保存 initial_snapshot.json。
7. 初始化成功后将临时目录原子重命名为正式运行目录，状态为 ready，返回 runId、Agent token 和状态文件路径。
8. 用户或操作员调用 scenario.start / scenario.next 后开始计时、注入事件；Agent 认领通知轮次并调用工具。

可以只创建状态文件而不推进剧本：

```bash
.venv-n2a/bin/python -m n2a_service create --task meeting-task
```

initial_state.json 是题目的初始定义；state.json 是某一次实验中持续变化的状态。回复、点赞、建议和通知都写到后者，原始 JSON 不会被改写。

## 每个事件的处理循环

```text
检查依赖与间隔 → 设置 event.at → 更新状态文件与通知
                                   │
                        notify / message：建立输入与 queued 轮次
                                   │
                         agent.turn.next 认领
                                   │
                  读取信息 → submit / update / cancel
                                   │
                  Hermes 返回 → bridge 自动 agent.turn.finish
                                   │
                    满足推进条件后注入下一事件
```

静默事件只写数据，不建立 Agent 轮次。默认 advanceWhen 为 agent_turn_finished；设为 delivered 时可在前一轮尚未结束时注入下一事件，通知轮次仍顺序认领。dependsOn 等待被引用事件的轮次终态，不等待用户同意。失败和超时也有终态，但不意味着评测通过。

系统时间直接跳到 event.at。delayAfterMs、agentTurnTimeoutMs、timeoutMs 使用真实毫秒，不按照相隔几天的模拟时间等待。

API 写操作、建议执行和调度通过文件锁串行化，并通过原子替换提交。写入前检查轮次状态；本轮结束或超时后的旧调用会被拒绝，不能继续污染后面的事件。

## 建议与用户选择独立运行

提交建议保存 summary、recommendation、actions 及可选 options。建议按创建顺序显示在对应通知下面，修改保留原位置。用户点同意时，操作员接口校验 id、expectedVersion 和状态，执行当前批准版本的动作，并保存每项实际返回结果。

来自同一微信联系人的新消息会将其相关待确认建议标记为 needsReview，防止直接批准旧方案。Agent 可以更新或撤回建议；跨 App 的语义冲突仍由 Agent 判断。已执行的动作无法靠修改建议撤销，应提出新的补救动作。

用户决定默认创建单独反馈轮次，让 Agent 知道用户选择与执行结果。剧本也可用 user.proposal.decide 声明决定，不提前写死模型回复。

用户策略支持 manual、approve、reject。后两种是固定自动测试策略，策略变更和决定会进入运行证据。按用户画像回答 Agent 提问的 LLM 模拟用户由 task.json 的 simulatedUser 配置，回复作为普通用户消息进入对话；它不替用户处理建议卡片。Mock 也是固定规则，不调用真实模型。

## 收尾与超时

所有事件注入、所有已建立轮次结束后，waitForPendingProposals 为 true 时继续等用户处理剩余建议；为 false 时允许带未解决项收尾。关闭后的运行只读，不能继续执行卡片。

总 timeoutMs 从首次 scenario.start / scenario.next 开始计算。暂停只暂停事件推进，不暂停真实时间预算。单轮超时记录失败终态；总超时停止整次运行。缺少规定评测、评测报错或未通过都不会得到 reward=1。

## 运行文件

```text
runs/n2a/<run-id>/
├── state.json                # 当前 App 状态、私有配置、审计与评测检查点
├── blobs/                    # 快照里不变的大块数据，按内容哈希各存一份
├── manifest.json             # 输入与实现代码 SHA-256、执行配置
├── initial_snapshot.json     # 初始化后的实际状态
├── inputs/                   # 本次运行冻结的任务包输入
├── agent-context/
│   ├── USER.md
│   └── MEMORY.md
└── evidence/                 # 运行终态后点击导出，或用 CLI 导出
    ├── state.json            # 一致性备份
    ├── initial_snapshot.json
    ├── final_snapshot.json
    ├── audit.jsonl
    ├── evaluation-0.json
    ├── events/              # after_event / after_turn / after_timeout 的 JSON 与索引
    └── result.json
```

`state.json` 是可直接读取的 JSON 对象，包含 state、configuration、audit、checkpoints 和 eventSnapshots。checkpoints 和 eventSnapshots 里的状态快照，较大的顶层部分（如 phoneApps、emails）写成 `{"$blob": id}`，内容在 `blobs/<id>.json`；同样的内容只存一份，长时间线的运行文件因此不会随事件数成倍膨胀。通过 RunStore 读取时会自动还原。仅服务端持有运行文件，Agent 只能通过 API 访问获准数据。

提交和写盘（2026-11-20 起）：服务在内存里保存已提交的运行，每个进程每个运行文件只有一个 RunStore。事务在一份私有版本上修改（state、configuration 等小部分复制一份；审计、事件快照、检查点、回退点这些历史只浅复制，条目在版本之间共用，只能追加、替换或删除，不能原地改）；成功且确有改动就立即成为已提交版本，抛异常则丢弃，原子性不变。写盘交给后台线程：合并一串提交写一次，没变过的历史条目复用上次的 JSON 文本，仍是临时文件加原子替换；文件改为紧凑 JSON（不再缩进）。和其他进程（如 Harbor 收尾脚本）之间仍用文件锁：本进程从第一次未落盘的提交起持有锁，写完才放，外部进程的事务因此等到完整数据；本进程没有未落盘的提交时，发现文件被别的进程替换就重新读取。`flush()` 等到落盘；进程正常退出、服务收到 SIGTERM、运行创建（重命名目录之前）和导出时都会落盘。写盘失败时提交仍在内存里并不断重试，`flush()` 超时会抛出最后的错误。被硬杀（SIGKILL、断电）时可能丢失最后几十毫秒的提交。`N2A_STORE_WRITES=sync` 改为每次提交在事务返回前写盘（内存模型相同，测试默认用这个）。

重启后端后读取同一 runs 目录会恢复运行状态。真实超时预算继续计算；刷新页面不会重新初始化。每次重新实验都创建新目录。
