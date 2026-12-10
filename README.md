# N2A Console

本仓库维护 N2A Studio、文档界面与 Studio API 客户端。源码取自 N2A-Center 的模块拆分基线 `b87836c8daf98d22ecd1d4b302e1d9e4d7e81410`，保留原有功能。源码采用 [Apache-2.0](LICENSE)，第三方与数据许可见 [NOTICE](NOTICE) 和 [LICENSE-DATA](LICENSE-DATA)。

需要 Node.js 22 和 npm。构建脚本只从本仓库和显式 peer 仓库读取列出的源文件；绝不读取集成仓库。默认相邻目录为 `../n2a-services`、`../n2a-phone`。可用环境变量覆盖：

```sh
npm ci --ignore-scripts
export N2A_SERVICES_DIR=/absolute/path/to/n2a-services
export N2A_PHONE_DIR=/absolute/path/to/n2a-phone
npm test
npm run build
```

依赖 checkout 需要使用兼容本分支的版本；服务类型仅作为编译期契约。输出在 `dist/`，构建中间文件在 `.module-stage/`，两者均可删除。console 先从 phone peer 构建 SDK。`DOCUMENT_ASSETS.txt` 和 `DOCUMENT_INPUTS.txt` 列出文档展示所需的基线资料。`doc-inputs/` 是只用于文档渲染的历史快照，公开文档 ID 映射到这里，不覆盖当前工作区或任务文件。

CI 使用仓库限定的只读 `N2A_SERVICES_READ_KEY` 和 `N2A_PHONE_READ_KEY` SSH deploy key 读取 peer。集成构建、跨模块测试与运行服务由工作区负责。

## HTTP 拒绝响应验证

独立标准库测试可直接运行，CI 也执行此命令：

```sh
python3 -m unittest discover -s tests -p test_http_body.py -v
```

实际 Studio Handler 的测试使用本仓库源码，并从显式指定的新装配树读取其余模块。用装配树的 Python 执行，`N2A_TEST_RUNTIME` 指向包含 `n2a_service/`、`n2a_orchestrator/` 和工作区 launch façade 的 `release/n2a/` 目录：

```sh
N2A_TEST_RUNTIME=/absolute/path/to/release/n2a \
  /absolute/path/to/release/n2a/.venv-n2a/bin/python \
  -m unittest discover -s tests -v
```

未设置该变量时，跨模块 Handler 测试明确跳过。测试只创建临时 HTTP server，不启动实验、模型或既有 Studio 服务。

2026-12-10 验证：旧 Handler 在鉴权早拒绝时没有消费 POST body，原上传测试诊断运行 30 次复现 5 次 `RemoteDisconnected`。旧版与拆分版的相关方法一致。这次独立修复在鉴权失败后排空合法、尚未读取且不超过 20 MiB 的 body，使用 250 ms 总期限。已读取的 JSON/ZIP 不重读，不执行业务或修改实验状态。新增测试覆盖完整 403、partial body、总期限、非法 framing 及状态隔离。

6 项标准库测试和 4 项实际 Handler 测试共 10 项通过。辅助模块的 Ruff 和 Python 3.12 类型检查通过。
