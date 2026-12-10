# 本地 N2A Studio 运行指南

范围：本机 macOS 实验，更新于 2026-11-18。任务包、Agent／模型、上传、保存实验和运行控制均使用完整 Python Studio。静态 HTTP 服务只提供只读回放；页面 HTTP 200 不代表实验已就绪。

## 本机整理后的安装

父工作区现在只使用基于 main 的 `N2A-Center/`。旧 `codex/voice-real-only` 安装及独立通知流／UI 工作区已归档。本机 Studio 使用 **3310**，签名电话回调使用 **3312**，启动器读取项目根 `.env`。旧 `studio-live-20261112.env`、3299／3302 和 launchd 命令属于以前的安装。

日常使用父目录的 `启动 N2A.command`、`停止 N2A.command`、`查看 N2A 状态.command`。其本机辅助脚本为 `n2a/runs/local-ops/manage_studio.py`，status 会核对进程身份及当前未完成实验。该脚本位于忽略目录，属于本机便利工具，Git 新克隆不会自动带入；恢复位置以父工作区 README 和本机操作记录为准。

登记的进程和日志位于 `n2a/runs/local-service/`。启动器在存在 preparing／running／stopping 实验时拒绝停止；停止服务不会撤销外部动作。重启电脑后需手动启动，旧 launchd 服务已在整理时卸载。

本机原生 Python 3.12 环境位于 `n2a/.venv-n2a` 与 `harbor/.venv`，Docker 使用 Desktop 的 `desktop-linux` context。`hermes-agent/`、Node 依赖和 `n2a/mobilegym-data/` 均为实际目录，不再链接旧工作区。Hermes runtime 镜像必须匹配源码与锁文件身份。模型、电话及实验配置继续留在私有位置。

## 新安装的手动启动示例

先按[仓库安装说明](../../../README.md#installation)准备环境，包括 `n2a_studio/requirements.txt`。确认端口空闲后，在 `n2a/` 执行：

```bash
DOCKER_CONTEXT=desktop-linux .venv-n2a/bin/python -u -m n2a_studio \
  --port 3200 --voice-port 3211 --env-file ../.env
```

打开 `http://127.0.0.1:3200/studio.html?ui=xiaoyi-v3`。这是新安装的通用端口示例，不是本机当前服务。已有工作区应复用登记服务及实际端口，避免额外启动一套。保存的实验仍按原访客归属隔离；冻结运行保留原源码和证据身份。

活动前端为 `n2a/dist-n2a`，旧产物保留在忽略的 `n2a/runs/ui-backups/`。在独立目录构建候选不会更新活动前端。

## UI 开发

先启动或确认 Studio，再在 `n2a/` 执行：

```bash
N2A_STUDIO_ORIGIN=http://127.0.0.1:3310 N2A_UI_PORT=3301 npm run dev:studio
```

3310 是本机后端；新安装改为 3200 或实际配置端口。`/api/studio`、`/api/n2a` 及所需素材路由转发到明确指定的后端。原 `npm run dev`／`admin.html` 属于另一套模拟器调试入口；Vite 返回 HTML 不能代替 Studio API。

## 验证与边界

依次核对 JSON session 握手与访客 Cookie、任务／Agent／模型目录、任务定义与初始状态、Docker／Compose 和固定 runtime、preparing／running／ready，然后验证关联的真实模型轮次与实际回复。确定性回放、真实推理和电话音频分别验收；一次文本成功不代表 PSTN、麦克风、全部组合或完整 PAB 成绩通过。

历史实验已归档到本仓库之外，近期实验留在 `n2a/runs/`。文件数量和 job.json 状态是快照，不代表持续的进程健康。操作前核对启动器／Studio 当前状态。本次文档更新不表示 home／HKSTP 已更新。参见[工作区指南](workspace-layout.md)、[服务契约](../api/n2a-service.md)、[部署文件边界](deployment.md)和[当前状态](../../../planning/STATUS.md)。
