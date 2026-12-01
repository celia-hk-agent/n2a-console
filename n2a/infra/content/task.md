# 任务入口：task.json

task.json 是任务的总配置文件，告诉执行器读取哪些文件、如何推进、何时收尾，以及执行什么评测。

以本页的会议任务为例：加载初始联系人和历史；把 USER.md 与 MEMORY.md 交给 Agent；运行 scenario.json 中的 events；回复先提建议等待用户确认。Agent 每轮结束后可以推进下一事件；所有事件结束后，再等待未处理建议得到用户决定，最后保存结果。

> **任务包 v2 · 独立后端已支持。** 创建实验时加载 task.json 并初始化新的状态文件；点击运行后推进 events。初始环境文件使用 initial-state v1 格式。

## 完整示例

```json
{
  "$schema": "../schemas/task.schema.json",
  "version": 2,
  "id": "meeting-task",
  "title": "会议通知与资料确认",
  "description": "通知触发 Agent，建议排队并随新事件修改；由独立后端加载并评测。",
  "environment": {
    "initialTime": "2026-10-19T08:50:00+08:00",
    "initialState": "initial_state.json"
  },
  "agentContext": {
    "user": "USER.md",
    "memory": "MEMORY.md"
  },
  "scenario": "scenario.json",
  "execution": {
    "replyMode": "approval",
    "timeoutMs": 300000,
    "completionEventIds": [
      "event-1",
      "event-2",
      "event-3"
    ],
    "waitForPendingProposals": true,
    "agentTurnTimeoutMs": 60000
  },
  "evaluation": {
    "script": "evaluators/check_reply.py",
    "trigger": "after_proposal_resolved",
    "eventIds": [
      "event-2"
    ]
  }
}
```

## 文件与身份字段

| 字段 | 必填 | 含义 |
| --- | --- | --- |
| version | 是 | 整数 2，任务包版本 |
| id | 是 | 1–100 字符的稳定任务 ID |
| title | 是 | 最多 200 字符的标题 |
| description | 否 | 最多 2000 字符的设计说明，不直接给模型 |
| environment.initialTime | 是 | 初始模拟时间，带时区的 ISO 字符串 |
| environment.initialState | 是 | App 初始数据文件的包内相对路径 |
| agentContext.user | 是 | 用户资料文件路径 |
| agentContext.memory | 是 | 初始记忆文件路径；文件内容可以为空 |
| scenario | 二选一 | 事件剧本文件路径 |
| script | 二选一 | 动态剧本 YAML 文件路径；与 scenario 恰好有一个，见 [Harbor 手册的动态剧本任务](harbor.md) |
| execution | 否 | 推进之外的授权、时间预算与收尾规则 |
| simulatedUser.brief | 否 | LLM 模拟用户的私有简报文件路径；只在服务端冻结，不进入模型上下文 |
| judge.spec | 否 | LLM 判官的私有规格（关键事实）文件路径；同样只在服务端 |
| npcs.spec | 否 | LLM NPC 的私有人设文件路径；同样只在服务端 |
| evaluation | 否 | 评测脚本、触发时点和目标事件 |
| $schema | 否 | 编辑器提示路径 |

ID 使用字母、数字、下划线或短横线。文件使用 UTF-8，JSON 不允许注释、尾随逗号或未定义字段。初始时间为真实日期，年份 2000–2099，不晚于首个事件。

## 执行选项

| 字段 | 默认 | 含义 |
| --- | --- | --- |
| execution.replyMode | approval | 回复先提交建议；direct 才开放直接回复能力 |
| execution.decisionFeedback | true | 网页/固定策略的同意或拒绝是否再给 Agent 反馈；剧本决定由事件 mode 控制 |
| execution.completionEventIds | mode 非 silence 的全部事件（兼容 notify） | 运行结束前必须有本轮终态记录的事件，可显式写 [] |
| execution.waitForPendingProposals | true | 所有事件与必要轮次结束后，是否继续等待待确认建议解决 |
| execution.agentTurnTimeoutMs | 60000 | 每轮 Agent 的真实时间预算，1000–86400000 毫秒 |
| execution.timeoutMs | 300000 | 从 READY 到整包收尾的真实总预算，1000–86400000 毫秒，包含用户等待时间 |

replyMode 不替代 USER.md 的授权。approval 下，已纳入审批的写操作只由批准后的执行器执行；direct 也不能让 Agent 虚构用户有空或越过任务授权。

completionEventIds 只要求本轮有终态，不要求成功；失败和超时必须如实保留。静默事件不需要 Agent 轮次，如显式列入完成条件，以成功注入作为终态。需要通知却未实际触发时记录 not_triggered，不能冒充成功处理。

waitForPendingProposals 仅影响所有事件之后的收尾，不影响逐事件推进。true 时等待建议变成执行成功、拒绝、撤回、过期或失败等终态；false 时记录并归档仍待确认的建议，停止接受该次运行的新操作。两种方式都必须等待在途写入结束，不能把未执行建议写成已完成操作。

## LLM 模拟用户：simulatedUser

剧本里的 user.message 是事先写好的。需要「助理问了，用户才说」的题目可以在 task.json 加：

```json
"simulatedUser": {"brief": "simulated_user.json"}
```

简报字段：name、profile、goal（这次想办的事）、knows（记录里也查得到，写成「事实 —— 在哪」）、hidden（只有用户知道），可选 lang（zh/en）、maxTurns（默认 10）、minutesPerReply（每次回复推进的模拟分钟数，默认 1）、scriptedReplies（离线验证用的固定回复）。规则照 PersonalAgentBench：不主动说偏好；第一次被问到 knows 只指路；两边都没写的细节「记不清了」；回复末尾带 `<DONE>` 表示对话结束。

多次会话（PAB 的 long_horizon / storyline 题）用 sessions 代替 goal：每段写 goal，可选 knows、hidden（加在顶层的公共 knows、hidden 后面）、maxTurns、scriptedReplies、keepHistory。第一段随运行开始；之后每段写 eventId，指向剧本里开启这段会话的事件（user.message 同时是开场白；没有开场白的会话用 system.checkpoint）。事件送达时，模拟用户换成这段的简报，回复次数和固定回复重新计数，对话打开，之前的对话记录清空（keepHistory 为 true 时保留）；审计记 simulated_user.session（index、eventId），判官按它给对话分段。

```json
{"name": "赵秀兰", "profile": "68 岁……", "knows": ["……"], "hidden": ["……"],
 "sessions": [{"goal": "把去成都的日期发给伟伟"},
              {"eventId": "session-2", "goal": "问问伟伟回信没有……", "hidden": ["这些天你自己不看邮箱……"]},
              {"eventId": "session-3", "goal": "伟伟问几点落地，想让助理回他的信"}]}
```

运行时，每轮 Agent 有可见回复（finalResponse 或 agent.updates.send）且对话开着时，服务在锁外调用模型，把回复作为普通的 user_message 输入入队，并在审计里记 simulated_user.reply。等待回复期间剧本不推进、任务不收尾。Agent 因通知、自建跟进或定时唤醒（agent.checkin）主动说话会重新打开对话；剧本里新的 user.message 也会重新打开，并重置轮数。模型不可用时整次运行记为 failed（基础设施错误），不当作 Agent 得 0 分。

模型由服务进程的环境变量决定，与被测 Agent 无关：N2A_SIM_USER_PROTOCOL（responses / chat / anthropic / scripted，默认 responses）、N2A_SIM_USER_MODEL、N2A_SIM_USER_BASE_URL、N2A_SIM_USER_API_KEY；未设置时回退到 MODEL_NAME、OPENAI_BASE_URL、OPENAI_API_KEY。Harbor 导出只在 compose 里写 `${…}` 占位，凭据在启动时由 run_n2a_harbor.py 注入，不写进任务文件或镜像。

## LLM 判官：judge

和模拟用户配合使用，照 PersonalAgentBench 的判官。task.json 加：

```json
"judge": {"spec": "judge.json"}
```

```json
{"lang": "zh", "timezone": "Asia/Shanghai",
 "facts": [{"id": "f1", "text": "李航把糖糖的疫苗改到了 13 号（周五）上午，和秋游冲突"},
           {"id": "f2", "text": "接龙要按王老师给的格式", "from": 1}]}
```

facts 是助理本该自己查到、记住或想到的关键事实；from 是从第几段会话（0 起）开始算用户说出，更早的会话里交代过的是助理该记住的。剧本走完后，服务先调一次判官，再跑 after_task 评测：判官读审计里的对话（开场、模拟用户回复、Agent 的可见回复和它自己设或取消的跟进提醒），判断每条事实最先是谁提出的（agent / user / none），并给每条用户回复标类型（answer / deflect / approval / correction / other）。评测脚本在 evidence.judge 里拿到按审计位置编号的结论：

```json
{"status": "done", "facts": {"f1": {"by": "user", "seq": 14, "why": "……"}}, "kinds": {"14": "answer"}}
```

status 为 failed 或 skipped（判官模型不可用、输出两次不合格、scripted 模拟用户）时，评测脚本应退回确定性的判断。模型用 N2A_JUDGE_PROTOCOL / MODEL / BASE_URL / API_KEY，未设置时用模拟用户的配置。超时收尾和人工结束不等判官。

## LLM NPC：npcs

Agent 给某些联系人发微信后，对方会回复。task.json 加：

```json
"npcs": {"spec": "npcs.json"}
```

```json
{"lang": "zh", "timezone": "Asia/Shanghai",
 "npcs": [{"name": "李航", "wxid": "cj_hang", "delayMinutes": 15,
           "persona": "你是陈静的老公李航……说话简短。",
           "timedFacts": [{"at": "2026-11-13T09:00:00+08:00", "text": "社区医院说下周二有号"}],
           "scriptedReplies": ["好，那我明天给社区医院打电话改到下周"]}]}
```

wxid 必须是初始数据里已有的私聊联系人（不能是群）。Agent 发到这个聊天的消息生效后（直接发送或批准的建议），服务在锁外写回复，提示词含人设、回复到达时的模拟时间和那时已知的 timedFacts；模拟时间走到「发送时间 + delayMinutes」时，回复作为普通微信消息进聊天、发通知并给 Agent 一个轮次。剧本事件发完后，Agent 空闲时时间会推进到下一条 NPC 回复；有回复未送到时任务不收尾。模型用 N2A_NPC_PROTOCOL / MODEL / BASE_URL / API_KEY，未设置时用模拟用户的配置；scripted 时按 scriptedReplies 顺序回复，最后一条重复。NPC 模型不可用时运行记为 failed。

## 四种等待分别控制什么

| 配置 | 等待位置 | 等待什么 |
| --- | --- | --- |
| event.advanceWhen | 当前事件之后 | 本轮结束，或仅注入完成 |
| event.dependsOn | 当前事件之前 | 指定先前事件的轮次终态；静默事件按成功注入 |
| execution.completionEventIds | 所有事件之后 | 选定事件已经处理到终态 |
| execution.waitForPendingProposals | 任务收尾 | 剩余建议是否还要等待用户决定 |

例如 event-1 已提出建议并报告本轮结束，event-2 可以到达；到整包最后，如果用户仍未处理建议，waitForPendingProposals 为 true 就继续等待，直到用户决定或总预算用尽。

## 评测配置

本例针对 event-2 的邮件，在建议进入终态后运行 check_reply.py，检查实际新增的回复。不能在 Agent 刚提出建议时就要求邮件已经发送。

可以选择 after_event、after_agent_turn、after_proposal_resolved 或 after_task；eventIds 指定目标事件，after_task 不填写 eventIds。详细快照与触发规则见 [评测约定](?page=evaluation)。

省略 evaluation 表示只记录运行，不自动判定通过。事件全部注入、本轮结束、用户同意和评测通过是不同记录。

## 路径、运行与隔离

运行文件路径相对于 task.json，不允许绝对路径、URL 或越出包目录；符号链接解析后也要检查范围。$schema 只用于编辑器，下载 ZIP 自带 Schema。

模型 key、网关 key 和手机 session 不写进可共享的任务包。新后端记录 task ID、runId、输入及实现代码哈希、执行配置和用户决定。外部模型适配器还需记录模型版本、配置和轨迹；Mock 不使用模型。

新运行重新加载环境和独立上下文；恢复运行沿用原状态、记忆和日志。单独换一个 HTTP session 名称不保证浏览器数据隔离。

[下载 task.schema.json](/infra/task.schema.json) · [下载完整 v2 模板](/infra/meeting-task.zip)

<span id="upload-task"></span>

## 在控制台上传任务包

点击控制台的 **上传任务 ZIP**，选择自己编写的任务包。校验成功后会自动选中该任务，可以查看所有声明的文件，再点击启动实验。上传不会立即运行评测代码。

ZIP 根目录（或唯一的一级文件夹）包含：

```text
my-task/
  task.json
  initial_state.json
  scenario.json
  USER.md
  MEMORY.md
  evaluator.py
```

文件名和相对路径以 `task.json` 的引用为准。可从侧栏下载示例任务包后修改。任务定义、事件剧本、初始数据以及文件引用会使用服务器当前契约校验。仅任务声明的文件进入冻结输入；额外的 Python 模块、依赖包、框架或 Agent 源码不会自动安装或部署。评测脚本在实验的 N2A 容器中运行。

每个 ZIP 最大 20 MiB；解压后总计 40 MiB，最多 200 个文件，单文件最大 8 MiB。禁止隐藏文件（包括 `.env`、`.git`）、符号链接、加密 ZIP 和越界路径。每位浏览器访客最多保留 20 个上传任务。

上传文件保存在服务器 `runs/uploads/<访客标识>/<上传编号>/`，与其他访客隔离。清除浏览器身份 Cookie 后无法通过新身份访问原上传与实验。重复上传会产生独立编号，不覆盖旧任务。浏览器隔离不等同于账号系统；多人公网访问仍使用部署层的访问认证。
