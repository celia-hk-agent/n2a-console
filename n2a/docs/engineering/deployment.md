# Deployment files and operations

Updated 2026-11-18. The shared application source starts from `main`; record the actual source commit, local patches, frontend hashes and runtime images for each deployment. Historical branch names and dated verification reports do not identify the software currently running on a server.

## Shared source and local operations

`deploy/` is an operator-local directory ignored by Git. It contains the specific home-server and HKSTP configurations; these are restored and backed up separately. A fresh clone or `git archive` does not include them. Git history still retains previously tracked home files; ignoring a directory does not erase old commits.

| Location | Purpose | Required separately |
| --- | --- | --- |
| Root `compose.home.yaml` | Home-server Compose entry point | `deploy/home/Dockerfile`, Nginx template and the operator's private host configuration |
| Local `deploy/home/` | Home Docker, gateway, egress and Cloudflare operation files | Restore the local operations bundle before building or starting Compose |
| Local `deploy/hkstp/` | Slurm setup, resource wrapper, frozen PAB batch controller and offline checks | Transfer support files separately from the versioned source; freeze a fresh batch before use |
| `n2a/runs/` | Private configuration, local evidence and generated artifacts | Preserve required experiment data and secrets during synchronization |
| `hermes-agent/`, `n2a/mobilegym-data/` | Pinned external Agent source and simulator media | Fetch the required revision and restore the media used by the selected task/UI |

The operator's local `deploy/README.md` links the machine-specific instructions and backup location. The shared document reader publishes this guide instead of ingesting the ignored directory. A missing local operations bundle blocks those server deployment commands; it does not prevent the ordinary local Studio/source workflow described in the [local operations guide](local-operations.md).

## Home-server boundary

The existing Compose entry runs Studio and the gateway on the Linux host network. Host/container source paths must agree because Studio launches Harbor sibling containers through the Docker socket. Model and phone configuration remain private; the gateway, Host/Origin checks, anonymous experiment ownership and signed Twilio callbacks retain their existing contracts. See [real calls](../api/voice-calls.md).

A source update does not update installed Harbor in an existing Studio image. Rebuild that image when its bundled Harbor, Python dependencies or Dockerfile change; preserve the previous image/frontend and private configuration before release. Frontend bundles do not include external simulator media automatically.

## HKSTP boundary

Cluster builds and experiments run inside bounded Slurm compute allocations. The restored controller retains CPU/memory constraints and owner/job/trial-scoped cleanup; it does not prune shared Docker caches. It freezes source/task/controller identities and preserves terminal records, including failures and capability zeros. Never overwrite a frozen batch to apply newer scripts.

The restored matrix is the original 120-position GPT experiment, not a generic matrix for every model. Historical GPT/Claude Code protocol-bridge runtime changes are not all present in main; the local bridge-image helper alone does not restore that integration. A new live batch requires its own compatibility checks. Historical cluster acceptance is recorded in the [integration ledger](../../../planning/MAIN_INTEGRATION.md) and [2026-11-13 evidence](../../../planning/integration/evidence/cluster-deployment-20261113.json).

## Verification and recovery

Before a release, identify active experiments/calls and retain the previous source/build/runtime identities plus the local operations bundle. Validate installation, gateway/JSON readiness, model inference, rollback and real phone audio as separate evidence classes. Offline tests and HTTP health alone do not prove live-model or carrier-call success. Historical server records do not prove present process health.

The 2026-11-18 change only organizes local deployment files and their documentation. It does not connect to servers, change keys, restart services or update existing experiments. Local ignored files require a separate backup; cloning main is not a recovery mechanism for them.
