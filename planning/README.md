# N2A-Center 工程总入口

维护日期：2026-11-18（目录入口与 README 核对）。这里是团队与后续开发会话的阅读入口，不另写一份架构事实。

**先看 [原有能力、已改内容与待办](STATUS.md)，再读所改模块的正式文档。** 历史方案、已实现行为、验证结论分别管理。各轮检查点、合入与验收以状态记录为准；2026-11-18 的本机整理和 README 修正在 2026-11-19 汇总进入 main 提交／发布流程，实际身份以 Git 提交和远端分支为准。本地提交不等于远端备份、团队合入或产品验收。

网页入口使用现有 Studio 同源的 `/infra.html?page=project`；原 `?page=overview` 继续保留任务指南。`?page=luma` 以当前界面图文介绍产品设计，`?page=design-history` 保留 V9 两张历史总图，`?page=status` 直接读取本台账。正文无需复制到另一套目录；机制与构建见 [文档站说明](../n2a/docs/engineering/documentation-site.md)。

## 按问题找文档

| 想知道什么 | 正式入口 | 维护角色与边界 |
| --- | --- | --- |
| 项目是什么，怎样安装 | [仓库 README](../README.md) | 集成维护；N2A-Center 入口，非仅 MobileGym |
| 全工程分层、启动和事件流 | [架构总览](../n2a/infra/content/architecture.md) | Runtime/Infra；当前容器、会话与评测关系 |
| 手机 OS/App 的内部结构 | [平台架构](../n2a/docs/platform/architecture.md)、[模块规范](../n2a/docs/platform/app/module-contract.md) | OS/App；不混同 Agent 产品愿景 |
| Agent/Harbor 如何执行，故障怎样查 | [中文工程手册](../n2a/infra/content/harbor.md)、[英文契约](../n2a/docs/api/harbor-hermes.md)、[本地运行手册](../n2a/docs/engineering/local-operations.md) | Runtime/Agent/Infra；中英同一行为，历史实验不当最新运行状态 |
| 状态、审批和业务 API | [N2A 服务](../n2a/docs/api/n2a-service.md)、[任务包](../n2a/docs/api/task-packages.md)、[UI 契约](../n2a/docs/api/ui-variants.md) | 接口与任务维护；唯一执行事实、版本/权限/回执 |
| 情景观察和模拟飞书边界 | [观察接口](../n2a/docs/api/observations.md)、[全景任务包](../n2a/task_packages/luma-world-task/README.md) | Runtime/任务；固定数据、不连真实外部服务，消息仍过版本审批 |
| 设计规则与 UI 版本 | [设计主规范](../n2a/design-system/MASTER.md)、[UI 版本说明](../n2a/docs/api/ui-variants.md) | UI；日常选择原版/小艺，Celia 为历史入口；完整验收待补齐 |
| 产品长期方向 | [产品 RFC](../n2a/docs/api/personal-center-evolution.md)、[Luma→Celia 审计](2026-11-06/Luma到Celia体验审计与重构方案.md) | 产品/UI/Runtime；提案不等于已上线 |
| 改过什么、为什么、验证到哪 | [当前状态台账](STATUS.md)、[详细团队记录](2026-11-06/团队改动说明与验收记录.md) | 集成维护；结果有范围、有证据、有未完成项 |
| 小艺 V3 与 Luma 全景任务进度 | [2026-11-07 实施记录](2026-11-07/小艺V3与Luma全景任务实施记录.md) | 本地候选可预览；区分确定性任务、浏览器、部署与真实模型证据 |
| 本机目录、服务与可清理材料 | [工作区指南](../n2a/docs/engineering/workspace-layout.md)、[目录审查](2026-11-12/项目目录审查与整理.md) | 区分当前源码、旧原型、工作区、原始证据和可重建缓存 |
| 家庭机与科学园部署文件在哪里 | [部署文件管理](../n2a/docs/engineering/deployment.md) | 区分共享源码、本机忽略的运维文件与历史验收；新克隆另行恢复部署包 |
| 如何长期迭代与评审 | [工程维护规范](../n2a/docs/engineering/maintenance.md)、[ADR 索引](../n2a/docs/engineering/decisions/README.md)、[变更记录模板](../n2a/docs/engineering/change-template.md) | 所有模块；流程规则与实际执行状态分开 |
| 文档有哪些、谁维护、是什么状态 | [文档注册表](../engineering-docs.json) | 稳定入口的机器可读清单；各领域内部仍沿用自己的索引 |
| 上游来源、许可证和升级方法 | [UPSTREAM](../UPSTREAM.md) | 集成维护；保留 Harbor subtree 与上游约束 |

角色表示职责，不是已指定人员；团队应在对应 PR/Issue 上指定实际负责人与审阅者。本仓库未提供 CODEOWNERS 文件；远端分支保护和强制评审配置需实时核验，本轮未检查其当前状态。

## 文档层次

```text
README + planning/README             项目与团队入口
planning/STATUS                     当前能力、改动、缺口和下一门槛
n2a/docs + infra/content             当前接口、架构与操作手册
n2a/design-system/MASTER             现行设计要求
n2a/docs/engineering/decisions       关键决定及替代关系
planning/YYYY-MM-DD                  当时的方案、实现说明与验收记录
planning/.../reference              可追溯设计参考，不是运行状态
n2a/runs                            本地原始证据/构建/备份，不进 Git
```

## 历史材料保留清单

- 2026-11-04：[产品演进方案](2026-11-04/产品演进方案.md)、[设计方法论](2026-11-04/reference/methodology-v9.md)、[V9 总图](2026-11-04/reference/overview-v9.zh.jpg)、[V9 六屏图](2026-11-04/reference/six-screens-v9.zh.jpg)、[来源记录](2026-11-04/evidence/source-map.json)。
- 2026-11-05：[本地部署与试验记录](2026-11-05/本地运行说明.md)。其中“当前实验”只指记录当时，不能作为今天仍可操作的会话。
- 2026-11-06：[UI 隔离初始方案](2026-11-06/UI版本隔离与双任务实施方案.md)、[团队接线与审查](2026-11-06/团队接线与评审顺序.md)、[改动与验收记录](2026-11-06/团队改动说明与验收记录.md)、[体验重构提案](2026-11-06/Luma到Celia体验审计与重构方案.md)。
- 2026-11-06：[本轮工程文档治理与本地版本记录](2026-11-06/工程文档治理与本地版本记录.md)，逐文件说明本轮改了什么、为什么，以及尚未完成的共享/备份建设。
- 2026-11-06：[文档站整合记录](2026-11-06/文档站整合记录.md)，说明原框架手册如何与 Luma/Celia 设计、状态和维护文档共享入口。
- 2026-11-07：[小艺 V3 与 Luma 全景任务实施记录](2026-11-07/小艺V3与Luma全景任务实施记录.md)，记录可选 renderer、只读观察、新任务身份、证据边界及尚待补齐的验收结果；不是部署/模型成功证明。

历史说明曾指向相邻 `html-demo-whatsapp-twitter-codex-claude` 工程；当前工作区已无该目录，其完整原型位置待核对。本仓库已保留上述设计参考；这些参考不等于完整旧网页备份。

## 每轮工作的最小闭环

1. 看状态和相关规范，写清本轮改变与不确定项。
2. 按模块实现，保留兼容与回退；相关规范同改。
3. 按实际影响验证，记录命令、版本、结果、局限。
4. 更新 STATUS 和本轮记录；重要决定补 ADR。
5. 检查文档与暂存 diff，形成可解释的本地提交；共享合入与发布分别记录。

入口检查：在仓库根执行 `python3 scripts/check_engineering_docs.py`。提交前执行 `python3 scripts/check_engineering_docs.py --require-tracked`。远端 CI 配置已提供，只有推送并在 GitHub 执行后才产生远端检查结果。

本轮继续实施：[Celia v2 与 Luma 剧本记录](2026-11-06/Celia-v2与Luma剧本实施记录.md)、[Luma 任务说明](../n2a/task_packages/luma-day-task/README.md)、[简报与执行边界 ADR](../n2a/docs/engineering/decisions/0002-source-linked-briefings.md)。

小艺 V3 的当前契约见[UI 版本说明](../n2a/docs/api/ui-variants.md)、[观察接口](../n2a/docs/api/observations.md)、[Luma world task](../n2a/task_packages/luma-world-task/README.md)和[ADR 0004](../n2a/docs/engineering/decisions/0004-fixture-observations-and-xiaoyi-v3.md)。

原地小艺交互：[产品设计与复杂场景](2026-11-07/原地小艺交互与上下文架构.md)、[英文接口契约](../n2a/docs/api/inline-command.md)、[ADR 0005](../n2a/docs/engineering/decisions/0005-in-place-command-context.md)。

2026-11-08 当前原地输入修订：[沿用原胶囊、按需澄清](2026-11-08/原地输入胶囊与按需澄清.md)。上一版架构记录与示意图保留为历史；网页 `?page=inline-command` 指向本轮修订。

2026-11-10：[此刻审批语义与紧凑布局](2026-11-10/此刻审批语义审查与修订.md)，从实际动作呈现允许对象，同步压缩共享胶囊和通知竖向留白。

2026-11-10 当前“此刻”交互：[事务主题与允许全部](2026-11-10/此刻事务与批量确认.md)，说明所有任务的共享呈现、批量范围、部分失败和实际验证边界。

2026-11-11：[桌面小组件与小艺入口契约](../n2a/docs/api/launcher-widgets.md)、[鸿蒙图标来源](../n2a/os/assets/app-icons/README.md)。桌面系统身份改为鸿蒙优先，Celia V1/V2 收入历史入口。

2026-11-11：[设计文档审查与负一屏修订](2026-11-11/设计文档审查与负一屏修订.md)，整理现行规则、历史参考、实现边界与验收门槛；当前手势为右滑进入负一屏。

2026-11-18：[非归档 README 审查与修正](2026-11-18/README审查与修正.md)，记录当前运行入口、确定更正和保留待核对的外部/上游内容。
2026-11-17：[动态剧本与 EventScheduleAgent 实施计划](2026-11-17/动态剧本与EventScheduleAgent实施计划.md)（当时的共用契约）、[实施记录](2026-11-17/动态剧本实施记录.md)（契约偏离、验证与未验证项）、[ADR 0015](../n2a/docs/engineering/decisions/0015-dynamic-demo-script.md)。本地已实现，未发布，尚未用真实模型彩排。
