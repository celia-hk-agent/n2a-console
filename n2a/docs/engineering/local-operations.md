# Local N2A Studio operations

Scope: local macOS experiments, updated 2026-11-18. Use the full Python Studio for tasks, Agent/model options, uploads, saved jobs and experiment control. A static HTTP server only serves read-only fixtures; HTML HTTP 200 does not establish experiment readiness.

## Consolidated installation on this machine

The parent workspace now uses one `N2A-Center/` checkout based on main. The old `codex/voice-real-only` installation and separate notification/UI checkouts are archived. This machine's Studio uses **3310**, signed voice callbacks use **3312**, and the launcher reads root `.env`. The older `studio-live-20261112.env`, 3299/3302 and launchd instructions describe earlier installations.

For daily use, open the parent workspace's `启动 N2A.command`, `停止 N2A.command` or `查看 N2A 状态.command`. Their local helper is `n2a/runs/local-ops/manage_studio.py`; its status command checks process identity and current unfinished jobs. This ignored helper is a machine-local convenience, not a file supplied by a fresh Git clone. The parent workspace README and local operations record identify its backup and restoration path.

The registered process/log live under `n2a/runs/local-service/`. Stopping through this launcher refuses while experiments are preparing/running/stopping. It does not undo external actions. Reboot requires a manual start; the old launchd services were removed during consolidation.

Python environments are local native Python 3.12 environments at `n2a/.venv-n2a` and `harbor/.venv`; Docker uses the existing Desktop `desktop-linux` context. `hermes-agent/`, Node dependencies and `n2a/mobilegym-data/` are real directories here, not links to archived workspaces. The Hermes runtime image must match its source revision and lock identity. Provider, phone and experiment configuration remains private.

## Manual startup for a fresh installation

Follow the [repository installation guide](../../../README.md#installation), including `n2a_studio/requirements.txt`. After checking that the ports are free, run from `n2a/`:

```bash
DOCKER_CONTEXT=desktop-linux .venv-n2a/bin/python -u -m n2a_studio \
  --port 3200 --voice-port 3211 --env-file ../.env
```

Open `http://127.0.0.1:3200/studio.html?ui=xiaoyi-v3`. These are generic fresh-install ports, not the current consolidated service. Existing workspaces should reuse their registered service and configured ports instead of launching this example alongside it. Saved jobs remain scoped to the original visitor. Frozen runs retain their source and evidence identities.

The active frontend is `n2a/dist-n2a`; previous artifacts stay under ignored `n2a/runs/ui-backups/`. Building a candidate in a separate output directory does not update the active frontend.

## UI development

Start or identify Studio first, then run from `n2a/`:

```bash
N2A_STUDIO_ORIGIN=http://127.0.0.1:3310 N2A_UI_PORT=3301 npm run dev:studio
```

3310 above is this machine's backend; use 3200 or the actual configured port on a fresh installation. `/api/studio`, `/api/n2a` and the required media routes proxy to that explicit backend. The original `npm run dev`/`admin.html` path is a separate simulator/debugger. Without a Studio backend, a Vite HTML fallback is not an API response.

## Verification and limits

Check the JSON session handshake and visitor cookie; task/Agent/model catalog; task definition and initial state; Docker/Compose and pinned runtime; preparing/running/ready; then a correlated real-model turn and actual reply. Test deterministic replay, live inference and phone audio separately. A successful text experiment does not validate PSTN, microphone quality, every harness/model or a complete PAB score.

Historical experiments are archived outside this checkout; current recent runs stay in `n2a/runs/`. File counts and job.json statuses are snapshots, not continuous process-health evidence. Check the current launcher/Studio before acting. No home/HKSTP update is implied by this document refresh. See the [workspace guide](workspace-layout.md), [service contract](../api/n2a-service.md), [deployment file boundary](deployment.md) and [current status](../../../planning/STATUS.md).
