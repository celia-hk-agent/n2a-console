# 本地工作区：N2A-Center、入口与产物

维护日期：2026-11-19。2026-11-18 的本机整理已将 `N2A-Center/` 作为唯一开发和运行目录。下面记录该工作区的组织方式；端口、任务和进程是否仍在运行，需用只读工具核对。

## N2A-Center 主要目录

| 目录 | 职责 |
| --- | --- |
| `n2a/studio/` | 实验控制台、手机界面集成 |
| `n2a/apps/`、`n2a/os/` | 模拟 App、手机桌面与系统能力 |
| `n2a/n2a_studio/`、`n2a/n2a_service/` | 实验启动管理、状态、事件调度、审批与评测 |
| `n2a/task_packages/` | 剧本、初始数据及评测器 |
| `n2a/integrations/`、`harbor/` | Agent 接入、容器执行和证据收集 |
| `planning/`、`n2a/docs/` | 当前进度、工程规范和接口契约 |
| `deploy/`（本机忽略） | home/HKSTP 操作文件，单独备份和恢复 |
| `n2a/runs/`（本机忽略） | 近期实验、日志、私有配置及本机操作记录 |

`N2A-Center/` 是独立 Git 仓库，基于 GitHub main。`hermes-agent/`、`n2a/node_modules/`、Python 环境和 `n2a/mobilegym-data/` 在这台机器上均已迁入当前目录，不再依赖旧工作区软链接。它们是源码之外的本机依赖，不随克隆自动携带。新安装按[项目 README](../../../README.md#installation)准备。

父目录中的顶层 README、启动/停止/状态 `.command`、`项目汇报/`、`research/` 和参考截图是本机工作区材料，不属于这个 Git 仓库。仓库内共享入口是项目 README 和本指南；父目录材料不会随着推送 main 自动上传。

## 日常运行

本机使用父目录的“启动 N2A.command”“停止 N2A.command”“查看 N2A 状态.command”，对应忽略目录中的 `n2a/runs/local-ops/manage_studio.py`。Studio 配置为 3310，签名电话回调为 3312，模型配置读取根 `.env`。当前进程身份、未完成任务、PID 和日志由该启动器核对；重启电脑后手动启动。

通用新安装示例的 Studio 默认端口仍为 3200，不能据此判断本机活动服务。完整手动启动、前端开发与验证步骤见[本地运行指南](local-operations.zh-CN.md)。真实 Agent 实验需要 Docker；静态 HTML 服务只能提供静态页面/回放，页面 200 不代表 Studio API 或模型就绪。

## 可共享与本机保留的内容

| 内容 | 位置 | 保存方式 |
| --- | --- | --- |
| 可复用源码、工具与测试 | `n2a/`、`harbor/`、`scripts/` | Git 版本控制，保留上游归属 |
| 当前契约、历史决定与已审阅证据 | `n2a/docs/`、`n2a/infra/content/`、`planning/` | 区分当前行为、提案和历史验收 |
| 模型及电话配置、原始实验和日志 | `.env`、`n2a/runs/` | 私有、本机保留；不整体提交 |
| 部署支持 | `deploy/home/`、`deploy/hkstp/` | 整体忽略；构建/部署前单独恢复，见[部署文件管理](deployment.md) |
| 当前前端与候选构建 | `n2a/dist-n2a/`、`n2a/runs/ui-builds/` | 可重建；候选构建不自动替换活动前端 |
| 外部源码、依赖与媒体 | `hermes-agent/`、`node_modules/`、`.venv*`、`mobilegym-data/` | 按固定版本/数据来源重新准备或恢复 |

近期实验留在当前 `runs/`；清理时保留的历史实验统一归档到父工作区，保留 ID、归属、冻结输入和证据。旧 N2A 工作区及 MobileGym 原型也已归档，不再承担日常运行。原 `output/` 的分析和冻结材料保留，适合汇报的报告/HTML 在父目录 `项目汇报/` 中集中阅读；这些本机材料与 Git 源码备份分别管理。

## 只读检查与下载包

从仓库根目录执行：

```sh
python3 scripts/workspace_doctor.py --workspace /path/to/通知中心agent
python3 scripts/workspace_doctor.py --workspace /path/to/通知中心agent --services --json
python3 scripts/workspace_doctor.py --workspace /path/to/通知中心agent --sizes
```

默认检查 Git、依赖软链接、前端资源和已保存的 job；`--services` 加查本工作区的 loopback 监听/JSON 握手，`--sizes` 递归测量目录。工具不启动实验、不调用模型、不读出凭证，也不删除文件。job.json 状态不等于进程存活，跨目录硬链接的大小也不是实际可回收容量。

`public/infra` 与 ZIP 由 `python3 n2a/scripts/dev/build_infra_assets.py` 在仓库根生成，使用 `--check` 核对同步。包内链接保持可移植；只修改源模板，不手工改变任务输入或下载镜像。

2026-11-12 的多工作区快照保留在[历史目录审查](../../../planning/2026-11-12/项目目录审查与整理.md)，不作为当前目录/服务清单。2026-11-18 的 README 修正及待核对项见[审查记录](../../../planning/2026-11-18/README审查与修正.md)。
