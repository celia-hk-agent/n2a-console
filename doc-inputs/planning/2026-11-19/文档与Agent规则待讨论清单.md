# 文档与 Agent 规则待讨论清单

日期：2026-11-19。范围：本次控制台／proposal 修改中顺手核对，不是全仓审计。基线为 `4e458eb6`。下面区分可确认的问题和待讨论的维护取舍；本轮只同步与功能变更直接相关的契约，其余不擅自重写规则。

## 已确认的入口与规则问题

1. **独立服务手册的工作目录不正确。** [n2a-service.md](../../n2a/docs/api/n2a-service.md) 的 Run locally 写“From the repository root”，但随后使用 `n2a_service/requirements.txt`、`python -m n2a_service` 和 `npm run dev`；这些实际位于 `n2a/`。从 N2A-Center 根直接照抄会找不到文件／模块。另外这里仍给出 3000/3100 的独立环境入口，应该与现行 Studio 的安装流程明确区分；[当前本机手册](../../n2a/docs/engineering/local-operations.md) 已将 3310 与新安装示例分开。

2. **Python 环境指引与本机实际安装冲突。** [n2a/AGENTS.md](../../n2a/AGENTS.md) 的 Benchmark Environment 要求优先 Conda，并假定已经安装；现行本机运行记录使用 native arm64 Python 3.12 的 `n2a/.venv-n2a` 与 `harbor/.venv`，还特意规避系统 Intel Conda。单独用 Studio venv 跑全套测试会缺 Harbor 包元数据／依赖；两个环境的组合路径只在忽略的 `runs/local-ops/README.md` 中写得完整。建议按模块列出可复现的命令，并把共享验证入口放进已跟踪文档，保留本机路径作为补充。

3. **“依赖 IDE 实时检查”对无 IDE 的 Agent 不成立。** [n2a/AGENTS.md](../../n2a/AGENTS.md) 的 Type-checking strategy 对小改动说无需运行 tsc，依赖 IDE live checker；当前命令行 Agent 没有可读取的 IDE 检查结果。这不是测试失败的证明，而是流程缺了可执行替代条件。建议按改动风险定义检查，允许无 IDE 会话使用相应的静态检查。

4. **视觉 Agent 与工具 Agent 的范围仍有残余歧义。** 同一份 [n2a/AGENTS.md](../../n2a/AGENTS.md) 开头已正确区分 MobileGym screenshot 与 N2A typed tools，但 Architecture / hooks/useTriggerGestures 又直接写“Agent is pure-vision, screenshot only”。这句话在旧视觉评测范围内成立，对本次 N2A Runtime 不成立。建议给旧规则增加明确作用域，而不是要求所有 Agent 都遵守纯视觉限制。

## 待讨论的维护取舍

5. **小改动闭环和全套文档要求的粒度不一致。** [维护契约](../../n2a/docs/engineering/maintenance.md) 一处说小型可逆修改只需短记录，另一处按 Runtime 变更要求同步 API、中文 Harbor、英文集成参考；再叠加 ADR、STATUS、翻译镜像及哈希，三个小功能也会触达很多文档。本轮照现行规则同步；建议讨论哪些语义有单一正式入口、其他文档只保留链接，以及 ADR 的明确触发条件。

6. **中文正文也维护一份完全相同的中文翻译。** `infra/documentLocales.json` 中的 [harbor.md](../../n2a/infra/content/harbor.md) 与 `harbor.zh-CN.md` 在基线和本轮都是逐字相同的中文文件，两者都需要同步哈希。当前测试可检查一致性，但它带来重复维护。建议讨论原文已经是中文时直接使用 canonical 文档；这需要先调整路由与测试，不能只删副本。

7. **STATUS 混合当前入口与大量历史交付快照。** [STATUS.md](../STATUS.md) 的新旧条目保留了“本地候选”“已部署”“尚未合入”等当时结论，正文还保留“核对日期：2026-11-11”。这些作为历史记录可以成立，但新 Agent 很难快速确定今天的源码／本机／远端／服务器版本。建议在顶部维护一小块当前状态矩阵，历史日期记录继续保留，不把历史验收改写成今天的验收。

8. **规则要求的本地提交／归档与普通修改的交付边界不够清楚。** [项目索引](../README.md) 的最小闭环提到本地提交，[维护契约](../../n2a/docs/engineering/maintenance.md) 又要求提交后生成并核验文档归档。需要讨论这是每次会话必做、里程碑必做，还是用户要求 checkpoint 时执行；当前层级没有清楚区分实现、提交、发布和部署触发条件。现有规则已明确本地提交不授权推送，这一点应保留。

## 顺手修复的实际运行问题

首次浏览器验收发现 `syncPhoneClock` 在预览没有 runId、旧状态为空时，会先比较两个 undefined，然后读取 `old.time`，导致手机卡在“加载中”。本轮已补显式空值判断和回归用例；独立构建的首次打开／默认模型／新模式选择已通过浏览器检查。这是运行 bug，区别于上面的管理规则讨论。

完整旧入口验证脚本还出现过网络空闲等待超时；本轮以 DOM 就绪及具体控件／手机根节点作为验收条件完成定向检查。未将该超时表述为完整 UI 切换矩阵通过。

## 本轮处理边界

默认模型、用户无操作模式和审批跳过的正式契约已随代码更新；新增的决定记录见 [ADR 0012](../../n2a/docs/engineering/decisions/0012-inactive-user-decisions.md)。上述通用管理规则暂留待讨论。检查器通过只说明注册／链接／部分元数据有效，不代表这些语义问题已解决。
