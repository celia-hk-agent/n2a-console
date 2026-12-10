# Real phone calls

Main supports real Hong Kong phone calls through Twilio. `codex/voice-real-only` and `codex/voice-full` are historical transport branches; deployment starts from main. SMS stays simulated.

## Boundaries

Manual dialing connects the browser microphone/speakers through the Voice SDK and never wakes the phone Agent. Agent dialing follows the existing proposal/approval contract and uses the Service mailbox plus host AgentPhone relay. `contacts.calls.listen` waits for real Twilio ASR, `speak` queues Twilio TTS and `hangup` ends the carrier call. The host retains provider credentials. All harnesses use the same tools.

Hong Kong numbers are normalized before dialing. Eight identical digits are rejected. Only one carrier call per host can be active. Call reservations and utterances have request IDs; uncertain dialing is never automatically replayed. Signed callbacks bind the account, parent call and sequence. The existing heartbeats, 600-second call cap and hangup watchdog remain.

The Phone app supports background calls, ringback, mute, hangup and recent-call history. Closing an ended call resets navigation without deleting history. Direct call history is restored from the host and merged with Service logs; Agent carrier duplicates are excluded and archived views stay scoped to their run.

## Home deployment

See [deployment instructions](../engineering/deployment.md). `compose.home.yaml` runs Studio and a reverse-proxy gateway on the Linux host network. The repository is mounted at the same absolute path on host and container so Harbor bind mounts resolve correctly. The gateway listens on loopback 3230; the existing YYHome tunnel serves `https://n2a.yjl.app`.

- `N2A_PUBLIC_ORIGIN`: allowed public HTTPS origin.
- `N2A_PROXY_KEY`: private gateway-to-Studio capability, not a browser credential.
- `N2A_VOICE_PUBLIC_URL`: fixed public callback URL. No quick tunnel is launched in this mode.

The console opens directly. Voice state/prepare/heartbeat/end require the trusted gateway and the page’s voice capability; infrastructure administration remains host-local. Anonymous visitor cookies continue to scope experiment ownership. `/twilio/*` validates Twilio signatures; `/health` exposes only `OK`. Provider/model credentials and voice configuration stay in private host storage and outside Agent contexts. A dedicated deployment App/Key prevents callback changes from affecting the Mac installation.

On an otherwise configured phone, a cached `ready=false` does not block backend recovery. The single prepare request checks/repairs the callback route before SDK connection. Errors are surfaced and dialing is not retried automatically.

## Verification

Mocked tests cover admission, signing, ownership, ASR/TTS mailbox behavior, hangup, direct console access and the trusted proxy boundary. A recipient must separately confirm actual bidirectional audio; health checks alone do not prove it.
