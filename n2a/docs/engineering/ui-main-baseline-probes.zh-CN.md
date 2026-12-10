# 原版桌面资源探测基线

日期：2026-11-11。用途：区分主线已有的可选资源探测与本次小艺整合引入的错误。

## 已确认的结果

在 **未修改的 `de15e55e5e40b6d9f75d99ac09269d9d3e7cbd53`** 上，以 `VITE_CDN_BASE=https://cdn.mobilegym.dev` 构建并加载原版桌面，复现以下 6 个 HTTP 404。全部来自同一主题的可选多语言字符串：

```text
https://cdn.mobilegym.dev/themes/5a6b76c4-cefa-45d7-8f2d-e39d3c4639f5/widget_2x2/strings/
  strings.xml
  strings_zh_CN.xml
  strings_zh_HK.xml
  strings_zh_TW.xml
  strings_zh.xml
  strings_en_US.xml
```

原版桌面、壁纸及应用图标正常显示。HTTP 响应监听记录有 6 个 HTTP 404、6 条对应控制台错误，零其他 HTTP 4xx/5xx 响应、零 JavaScript 页面异常、零写请求。**这不是“零控制台错误”或“零全部网络失败”的结果。** 主线的 `os/wmr/engine/resourceStrings.ts` 会依次探测基础文件和语言候选；缺失时返回空字符串表。本次整合没有修改该逻辑。

构建页面 SHA-256：`8650304c266ceb5ee12a153948ada5411b91a2f338b4d4e13b4d0b8ca0714fa3`。使用整合分支生成的会议回放第 2 阶段，其文件 SHA-256 为 `58c753d0b3bf08efa906eee9ee6426dc1fdc16cdee1ae16333f6ffad34530c10`。

## 复现与证据范围

```bash
# 在独立的、干净的 main 基线工作树 n2a 目录构建
VITE_CDN_BASE=https://cdn.mobilegym.dev npm run build:n2a

# 在整合工作树 n2a 目录运行；使用临时本地端口，不占用演示服务
N2A_BASELINE_ROOT=/absolute/path/to/main-baseline/n2a \
N2A_BASELINE_FIXTURE=/absolute/path/to/integration/n2a/public/ui-replays/meeting-task.json \
node scripts/dev/verify_ui_main_baseline.mjs
```

脚本校验基线提交与已跟踪源码无改动，直接提供该基线的构建文件，并访问真实官方 CDN。手机状态由只读回放注入；`/api/sdcard` 在此静态 harness 中明确返回空扫描结果，避免把缺少运行服务器误记为源码错误。它没有启动 Agent、运行任务、真实通话或 PAB 评测。

原始 HTTP 记录、控制台记录、构建及回放指纹保存在 `runs/ui-integration/main-baseline/baseline-results.json`；人工检查的桌面截图为同目录下 `original-main-desktop.png`。运行产物不提交 Git。

## 整合检查的判定规则

`verify_ui_integration.mjs` 与 `verify_ui_load_isolation.mjs` 保留所有原始日志。只有上述**精确 URL**、**HTTP 404 回执**及对应浏览器资源加载错误同时匹配，才列入 `expectedBaselineProbes`。其他 HTTP 失败、JavaScript 页面异常、WMR 错误及未知控制台错误仍使检查失败。

## 整页导航中断的独立对照

最初矩阵在验证默认选择器后立即执行 `page.goto`，当时默认两个小组件仍在加载。同步诊断与 `requestfailed` 监听建立了以下对照：

| 对照 | WMR 控制台结果 | 请求结果 |
| --- | --- | --- |
| 未修改的 main：等待桌面资源稳定 | 0 条 WMR 错误 | 6 个已述 locale 404 |
| 未修改的 main：刚挂载即整页导航 | 2 条 `load / TypeError: Failed to fetch` | 两个 `manifest.xml` 均为 `net::ERR_ABORTED` |
| 整合版：刚挂载即整页导航 | 相同两个来源、相同错误 | 与测试切换整个文档同时发生 |

中断来源分别为官方 CDN 主题 `5a6b76c4-cefa-45d7-8f2d-e39d3c4639f5` 与 `b8006e83-c497-4642-9815-f674b82842b0` 的 `widget_2x2/manifest.xml`。因此矩阵现在等待首次默认入口网络稳定后再换整个文档，结束时也等待稳定再做错误判定。**不修改 WMR，不丢弃日志，不豁免 WMR 错误。** 原版与小艺之间的原地切换检查仍保持原步骤和严格断言。

诊断记录在 `runs/ui-integration/main-baseline-unload/baseline-results.json`（主线中断对照）与 `runs/ui-integration/ui-matrix-final/wmr-diagnostic.json`（整合版同步错误详情）。主线中断诊断预期触发严格错误断言，不能记作通过的 UI 验收。

扩展的 `requestfailed` 诊断还观察到主线 WMR 的部分图片候选请求被 Chrome 以 `ERR_BLOCKED_BY_ORB` 阻止，这类请求没有 HTTP 响应事件，未纳入上述 6 个 locale 404 分类。本轮不声称验证了所有网络候选资源；原始诊断保留，未修改主线图片加载器。
