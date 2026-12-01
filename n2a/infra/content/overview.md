# 剧本设计者指南

> 本页保留原有任务与框架指南。[工程文档中心](project.md) 提供统一导航；[Luma / Celia 设计与总图](luma.md)、[当前工程状态](../../../planning/STATUS.md) 和 [维护规范](../../docs/engineering/maintenance.md) 已在同一站点收录。

一套任务包定义一道通知驱动的 benchmark 题目：手机初始环境、用户背景、按序发生的 event，以及评测规则。N2A 加载环境，注入事件，唤醒 Agent，并记录建议、用户决定和实际操作。

N2A 基于 [MobileGym](https://github.com/Purewhiter/mobilegym) 构建。Agent 通过 API 读取和操作模拟手机，建议显示在通知栏的“小艺助手”中。

**第一次使用：先读 [从零单步跑一次](?page=walkthrough)。** 从启动命令开始，按顺序验证初始化、静默事件、通知唤醒、真实工具调用、用户决定和运行时结束信号。每一步都有页面操作、代码例子和预期结果。

> **本文使用 Event 契约 v2**
>
> 新文档、JSON 示例和下载统一使用 events / eventId。[独立实验运行](/runtime.html) 已接入完整任务包、JSON 状态文件、轮次结束、建议修改／撤回和自动评测。原调试台保留旧格式；启动命令和两个入口的差异见 [当前实现与迁移](?page=compatibility)。

## 一条事件怎样被处理

```text
注入 event-1 → 更新 App、弹通知 → 唤醒 Agent
                                      │
                         查询信息，提交或维护建议
                                      │
                         Hermes 返回 → 桥自动记录本轮结束
                                      │
                         满足间隔后注入 event-2

建议另行排队 → 用户确认具体版本 → 执行手机 API → 显示真实结果
```

本轮结束不等于用户已经同意，也不等于操作成功或评测通过。Agent 可以提出建议后结束本轮，让后续事件到来；新事件可能使它修改或撤回已有建议。

## 标准任务包

```text
meeting-task/
├── task.json
├── initial_state.json
├── USER.md
├── MEMORY.md
├── scenario.json
└── evaluators/
    └── check_reply.py
```

| 文件 | 职责 | 谁读取 |
| --- | --- | --- |
| task.json | 指定文件路径、授权模式、时间预算、运行结束条件和评测脚本 | 任务执行器 |
| initial_state.json | 手机和 App 在首个事件前已有的数据 | 初始化器 |
| USER.md | 用户身份、偏好和授权范围 | Agent |
| MEMORY.md | 开始前已知的信息、经验 | Agent |
| scenario.json | 外部事件、时间、通知开关与推进规则 | 剧本运行器 |
| evaluators/*.py | 根据运行证据判断表现 | 评测器 |

例如 task.json 中的 `"initialState": "initial_state.json"` 指定初始数据文件，`"scenario": "scenario.json"` 指定事件剧本。具体联系人、消息和外部事件各自写在对应文件，不需要重复放进入口文件。

未来事件、评测代码和答案不提供给 Agent。实际建议来自 Agent 的工具调用，不预先写死在剧本中。初始化状态通过手机 API 按需查询。

真实 Hermes 的 Docker 架构、通知桥、完整流程和命令见 [Harbor 与 Hermes 实践](?page=harbor)。

## 阅读顺序

1. [任务入口](?page=task)：确定读取哪些文件、如何结束运行。
2. [初始环境](?page=initial-state) 与 [用户资料与记忆](?page=context)：准备环境和 Agent 背景。
3. [事件剧本](?page=scenario)：定义 events、模拟时间、静默事件和推进条件。
4. [Agent 接入与唤醒](?page=agent)：了解 Hermes API 工具、提示词和本轮结束协议。
5. [小艺助手建议队列](?page=proposals)：了解建议显示、确认执行、修改与撤回。
6. [初始化与运行](?page=lifecycle)、[评测约定](?page=evaluation)：约定加载、收尾和证据。
7. [完整示例与交付](?page=example)、[当前实现与迁移](?page=compatibility)：下载模板并核对可运行范围。

## 当前实现状态

| 能力 | 状态 |
| --- | --- |
| 微信、邮件、朋友圈 API；模拟时间和通知 | 已实现 |
| 旧版剧本校验、间隔与依赖 | 已实现，语义见迁移章 |
| 回复草稿卡片与用户同意／拒绝 | 已实现，支持微信／邮件回复 |
| Mock Agent | 已实现，固定规则，不调用真实模型 |
| Hermes 原生 API 工具与通知监听 | 已实现适配；真实推理需配置模型与凭据 |
| events v2 与 agent.turn.finish 推进 | 独立后端已实现 |
| 通用建议队列、actions、update / cancel、版本校验 | 独立后端已实现 |
| 整包初始化、独立 USER/MEMORY 生命周期 | 独立后端已实现 |
| 自动评测调度 | 独立后端自动调用，保存真实证据 |

Schema 验证结构，不能自动完成初始化或实现工具。旧调试台的 scenario.load 仍保留手机数据；新后端通过创建运行加载 initial_state.json。
