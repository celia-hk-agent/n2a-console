# 工程与设计文档

**面向 Agent 时代的 OS UI/UX：原版默认，小艺可选，共享一套执行事实。** 本页说明长期结构；实际交付范围、验证和部署状态以整合清单为准。[查看整合进度与合入清单](../../../planning/MAIN_INTEGRATION.md)。

<div class="design-visual" role="group" aria-label="阅读路线"><div class="design-grid"><div class="design-node"><small>为什么</small><b>产品与体验</b><span>目标、主要界面、阅读负担和交互</span></div><div class="design-node"><small>怎样连接</small><b>契约与实现</b><span>UI 隔离、共享状态、版本与权限</span></div><div class="design-node"><small>做到哪里</small><b>验证与交付</b><span>基线、证据、待完成与回退</span></div></div></div>

## 1. 按问题开始阅读

| 你想了解什么 | 正式入口 |
| --- | --- |
| 产品想带来什么价值 | [图文产品导读](luma.md) |
| 界面、交互与视觉怎么统一 | [OS UI/UX 设计规范](../../design-system/MASTER.md)；[主线原版基线](../../design-system/ORIGINAL.md) |
| 原版与小艺如何接入同一个系统 | [可选 UI 与共享执行契约](../../docs/design/optional-ui-contracts.md) |
| 这次改了什么、剩下什么 | [主线整合清单](../../../planning/MAIN_INTEGRATION.md) |
| 系统如何运行与部署 | [架构](architecture.md)、[Harbor](harbor.md)、[部署](../../docs/engineering/deployment.md) |
| 电话、NPC 与 PAB 如何工作 | [主线通话](../../docs/api/voice-calls.md)、[NPC](../../docs/api/npc-world.md)、[任务／模拟用户／Judge](../../docs/api/task-packages.md) |
| API 和任务格式 | [API reader](?page=api)、[任务设计指南](overview.md) |
| 以前的设计在哪里 | [历史总图与来源](design-history.md) |

## 2. 哪些是当前要求，哪些是参考

设计规范与共享契约随实现更新；规范要求不等于每项都已验收。`planning/MAIN_INTEGRATION.md` 管理本轮进度，避免多个状态表互相矛盾。历史 Luma 总图与小艺 `.7` 截图单独标注，只解释设计沿革。

文档首页、产品、图文规范、共享契约和维护规则提供完整中英对照，默认中文。未登记翻译的主线正文保留原文；API reader 直接读取本次构建生成的目录，不用旧翻译表替换方法。通话、PAB 和部署内容继续引用主线原文，避免过时翻译遗漏能力。

## 3. 开发与验证

改动先说明范围、原因、影响、验证和回退，再以 PR 审查。团队成员使用独立 worktree；UI 选择器隔离呈现，不能替代源码隔离。原版默认流程必须正常，可选功能未通过可保持关闭。

[维护规则](../../docs/engineering/maintenance.md) · [双 UI／五剧本验证](../../scripts/dev/README.ui-verification.md) · [源码与主线安装说明](../../../README.md)。


本地新增的统一日历、DeepSeek 与回滚兼容状态见 [2026-11-12 同步记录](../../../planning/2026-11-12/同步主线UI与保留本地功能.md)。
