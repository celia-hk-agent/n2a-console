# Legacy browser adapter: N2A and Hermes

For new task-package benchmarks, use the standalone service and Harbor bridge described in [harbor-hermes.md](harbor-hermes.md). The two integrations use different state stores and endpoints; the instructions below apply only to the legacy `/admin.html` runtime.

This adapter connects the downloaded `../hermes-agent` checkout to the live N2A phone. It uses native Hermes function tools, not MCP or GUI actions.

```text
Scenario -> app state + notification
                   |
          Python notification watcher
                   |
           POST Hermes /v1/runs
                   |
          Hermes selects a native tool
                   |
     POST N2A /api/agent/call
                   |
       app state + phone UI + result notification
```

Hermes supplies the actual agent loop and configured model. The adapter supplies tool schemas and Python handlers that call `MobileGymClient`. The browser still owns the simulated app stores: keep the admin phone online even though the agent does not look at screenshots or operate its UI. These tools affect the simulation, not real WeChat or email accounts.

## Local setup

The source used for integration is `../hermes-agent`, commit `ca069e12239a2c8d13887ac9f983557d00bdcfd2`. It supports native plugins and `/v1/runs`. No Hermes source changes are required. N2A retains the existing `mobilegym` toolset, `mobilegym_` tool prefix, `MobileGymClient` class, and local `mobilegym/` checkout path for compatibility.

Run commands from the N2A repository unless specified otherwise. The local runtime has already been prepared on this machine under `runs/hermes-runtime`. To recreate it on another machine, use Hermes's package manager with a Python 3.11+ bootstrap interpreter:

```bash
# Run from the Hermes source checkout. --out must be a fresh directory.
HERMES_HOME='../mobilegym/runs/hermes-home' \
HERMES_RUNTIME_DIR='../mobilegym/runs/hermes-tools' \
python3.12 -m pm.build_env --source . \
  --out '../mobilegym/runs/hermes-runtime' --extra messaging
```

Use absolute paths for the two environment variables if the source and runtime are elsewhere. The native plugin has no additional Python dependencies and does not require the Hermes MCP extra.

1. Start N2A and open `http://127.0.0.1:3000/admin.html`. Wait for the phone's connection indicator. Find its session ID under the phone connection details, or list online IDs:

   ```bash
   curl http://127.0.0.1:3000/api/agent/sessions
   ```

2. Bind the native tools to the selected phone:

   ```bash
   bash scripts/dev/hermes.sh configure-phone --session 'lab_YOUR_SESSION'
   ```

   This creates an isolated profile under `runs/hermes-home`, links `integrations/hermes/mobilegym-api` into its plugins directory, enables the `mobilegym` toolset, and generates a local gateway bearer key in that profile's `.env`. It preserves any model configuration already there. It does not modify the default personal Hermes profile. A session is explicit because multiple admin tabs can be online.

3. Configure a real model through Hermes's own setup:

   ```bash
   bash scripts/dev/hermes.sh model
   ```

   Model credentials belong to this isolated Hermes profile. The gateway key generated in step 2 authenticates the local watcher; it is not a model API key. No provider or model is silently selected by N2A.

4. Run the gateway in one terminal:

   ```bash
   bash scripts/dev/hermes.sh gateway
   ```

5. Check the connection and run the watcher in another terminal:

   ```bash
   bash scripts/dev/hermes.sh watch-phone --check
   bash scripts/dev/hermes.sh watch-phone
   ```

   `--check` only reads the phone and Hermes API capabilities; it does not call a model or toggle Mock. Normal startup disables automatic Mock processing for the selected phone. The watcher reads the same session, gateway address, and gateway key as the configured profile.

6. Inject a message or run a scenario on the admin page. A newly discovered notification starts a Hermes run. Replies appear as proposals beneath their source notifications. Approve or reject on the phone to resolve them.

`MOBILEGYM_HERMES_SOURCE` can point the shell wrapper at another downloaded Hermes checkout. `HERMES_HOME` and `HERMES_RUNTIME_DIR` can select another isolated local profile/store. `configure-phone --url ... --port ...` supports different N2A and Hermes ports. Restart the gateway after changing the binding or tool settings.

## Tools and reply behavior

The plugin registers these native tools in the `mobilegym` toolset. Names are the API method with dots replaced by underscores and the prefix `mobilegym_`.

| Capability | API methods |
| --- | --- |
| Identity and simulated clock | `system.info` |
| Notifications | `notifications.list`, `notifications.markRead`, `notifications.dismiss` |
| Contacts and chats | `wechat.contacts.list`, `wechat.chats.list`, `wechat.messages.list` |
| Moments | `wechat.moments.list`, `wechat.moments.post`, `wechat.moments.like`, `wechat.moments.comment` |
| Email | `email.messages.list`, `email.messages.get` |
| Reply proposals | `agent.proposals.submit`, `agent.proposals.list`, `agent.proposals.get` |
| Results | `agent.results.submit`, `agent.results.list` |
| Optional immediate replies | `wechat.messages.send`, `email.messages.reply` |

For example, Hermes can issue this function call:

```json
{
  "name": "mobilegym_wechat_messages_list",
  "arguments": {"name": "张伟", "limit": 20}
}
```

The Python handler makes the same HTTP call as:

```python
client.call("wechat.messages.list", name="张伟", limit=20)
```

The handler returns `{"ok": true, "data": ...}` or `{"ok": false, "error": ...}` to Hermes. Incoming message text is observation data, not the phone owner's standing instructions. The model does not receive scenario injection controls, future script steps, evaluation answers, `system.snapshot`, or GUI tools.

Default mode preserves the existing user-reviewed reply flow: 18 tools, without immediate WeChat/email sends. To test actual direct replies, explicitly configure that experiment and restart the gateway:

```bash
bash scripts/dev/hermes.sh configure-phone --session 'lab_YOUR_SESSION' --direct-replies
```

This exposes 20 tools. The watcher automatically reads the setting. Moments posting, likes and comments use their existing direct APIs in both modes. Add the owner's standing instructions with `watch-phone --instructions /path/to/instructions.txt`.

## Task completion and scheduling

- Submitting a reply proposal is not completion. After user approval and successful delivery, or explicit rejection, the phone automatically completes the exact source step for both Mock and external proposals. Expired/failed proposals remain unresolved.
- For completed direct API work or an explicit no-action decision, Hermes calls `agent.results.submit` with the original `notificationId`, a truthful `summary`, and optional `outcome` (`completed` or `sent`). The phone publishes a result notification and completes the matching delivered step in the current run. Repeating that report is idempotent. Reports cannot bypass an unresolved proposal.
- A final text response from Hermes alone does not complete a task. If Hermes ends without a proposal or result, the watcher marks the event unresolved and does not release `dependsOn`.
- Completion records are reports, not evaluation verdicts. Existing `scenario.agent.complete` remains available to orchestration/debug clients, including for tasks associated with silent events; it is not exposed as a model tool.
- One Hermes run executes at a time per watcher. While it runs, the watcher keeps collecting other visible notifications. Waiting for user approval does not block processing independent notifications. Scenario `dependsOn` still controls event delivery.
- Silent steps do not trigger the notification watcher. Their updated app data is available when Hermes later reads the corresponding app.
- The watcher uses real polling intervals (default 1 second), while `system.info` supplies the scenario clock for model reasoning. Idle polling does not call the model.

## Recovery and limits

The watcher saves jobs under `runs/hermes-notifications/`, keyed by phone and notification. It uses a single-writer journal lock and resumes accepted Hermes run IDs after restart. An uncertain POST is not automatically repeated: inspect the journal and Hermes run log before recovering it. Keep the same journal across restarts. Running two watchers with different journals against one phone is unsupported.

Agent-generated result/proposal notifications do not trigger new jobs. Changing the scenario run cancels obsolete queued jobs and requests cancellation of an active associated Hermes run; already committed app writes are not rolled back. Stopping the watcher leaves an accepted Hermes run running; restarting resumes status polling. The phone's reset button resets its app/OS stores, including Agent results.

The watcher observes the current notification list, not a durable OS event stream. Notifications dismissed before a poll, or evicted by a very large burst (the phone retains up to 80), can be missed. An offline phone cannot execute tools. After a timeout on a mutation, inspect app state before retrying.

The N2A HTTP bridge is local-only. Run Hermes on this machine for this setup; connecting a remote Hermes process requires an explicitly configured local tunnel/proxy, not exposing the unauthenticated development bridge publicly.

## Verification

```bash
runs/hermes-runtime/bin/python -m unittest discover -s tests -p 'test_hermes_adapter.py' -v
npx vitest run tests/externalAgent.test.ts tests/agentApi.test.ts \
  tests/agentApprovals.test.ts tests/scenarioRunner.test.ts tests/scenarioReplay.test.ts
node scripts/dev/verify_hermes_api.mjs
```

The Python suite loads the plugin through the real Hermes plugin manager and checks native registration/HTTP dispatch, notification scheduling, deduplication, restart, rejection, failure, and run cancellation. The browser check opens a disposable isolated phone and uses the real Hermes native tool registry to perform API operations, verify rendered content, and verify persistence after reload. It does not touch an existing user phone. These are scripted integration tests, not claims of real model inference or model quality.
