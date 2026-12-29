# T3 Code web + CLI

Use Node 26.15.1, pnpm 12.26.0 and Git on Linux. Clone this repository **without**
`--recurse-submodules`, then run from the repository root:

```sh
pnpm run setup
pnpm run check
pnpm run build
pnpm start --version
```

`setup` checks out the pinned `t3code` revision sparsely, applies the patches in
`patches/`, and installs the web and server workspace dependency trees plus build
and check tools using the upstream frozen lockfile. It is safe to repeat with the
patches already applied. A modified submodule is expected. Keep local changes in
parent-repo patches rather than changing the submodule pin to an unpublished commit.

`check` covers web, server and shared packages. For the focused transcription tests,
install Playwright Chromium once if needed, then run the tests:

```sh
t3code/apps/web/node_modules/.bin/playwright install --only-shell chromium
pnpm test
```

`build` builds the web client and Node CLI, copies the client into
`t3code/apps/server/dist/client`, and smoke-tests the CLI. Keep the installed
workspace dependencies; this is not a standalone executable. `pnpm start` runs
`t3code/apps/server/dist/bin.mjs`.

For official T3 Connect, copy `t3code/.env.example` to `t3code/.env` before building
if you do not already have that file. For OpenAI dictation, set the optional Base URL
in Voice settings. Set `T3_OPENAI_TRANSCRIPTION_MODEL` in the server process environment
to override the example environment’s `codex/codex-transcribe`, e.g. `T3_OPENAI_TRANSCRIPTION_MODEL=whisper-1 pnpm start`.

For a Linux glibc release, run `APP_VERSION=0.1.18-c.3 pnpm run build` in a clean checkout using the public example
environment, then run `node scripts/archive.mjs`. For upgrades, extract the previous
trusted release and run `T3_PREVIOUS_CLIENT=/path/to/previous/client node scripts/archive.mjs`
instead. This keeps the previous frontend’s hashed JS/CSS chunks available to open tabs
without replacing the new entry point. Reload the tab to enable new UI features. The archive task requires the
submodule pin to match the exact official stable tag, never a nightly or branch tip.
Publish the resulting
`t3-linux-<arch>.tar.gz` as a regular GitHub release tagged
`v<upstream version>-c.<revision>`. The archive includes the patched PWA
and platform runtime dependencies. Run with Node 26: `node bin.mjs serve`.

## Android app sessions (experimental, disabled by default)

For trusted development APKs only. On a Linux x86-64 server with `/usr/bin/docker`
and a local Docker Engine, install apksim 0.109.0 as the server operator:

```sh
docker --host unix:///var/run/docker.sock pull --platform linux/amd64 ghcr.io/aglose/apksim@sha256:5c8530d0a7ff89862f18704d1103d07747f681249f73b13812892bffed63f58f
```

Set `T3_ENABLE_APKSIM=1` in the server environment and restart. For rootless
Docker set `T3_APKSIM_DOCKER_SOCKET` to the absolute local socket path and use
that same socket for the pull. Remote Docker contexts are not supported. Docker
access is powerful: do not expose the socket to clients or run untrusted builds.

Turn on **Use devices**, then choose **Devices → Add source → Android app
(apksim)**. Enter the APK path relative to the thread workspace. Build separately
(e.g. `./gradlew :app:assembleDebug`), then open the preset under **Android apps**.
Use a standalone APK with x86-64 native libraries or no native code. The app is
offline; Play Services, ARM-only libraries and full OS emulation are not provided.
**Run latest APK** starts fresh. Closing stops the app and discards its data.
Agent control additionally requires **Agents can use devices**.

Run `node --run test:device` for focused checks. The real runner test requires
`T3_APKSIM_TEST_APK` pointing to the absolute path of the v0.109.0 test APK on
a disposable host with the pinned image. Setup never downloads either asset.
Do not deploy until the live fixture and media authorization checks pass.

To roll back, stop sessions, remove sources, unset the opt-in and restart.
Verify no owned containers remain, then remove `apksim-device` from setup and
rebuild from a clean pinned checkout without its patch. Never prune shared Docker resources.

## Project Notes

Open **Notes** in the right panel to create, search, edit and preview Markdown notes.
The active environment stores notes in its server database, not in the Git checkout.
Threads and worktrees belonging to the same T3 project share notes. Clients with access
to that project on the same server can read them; notes are not a private secrets vault.

Use **Save to Notes** on a message to copy its text into a new note. **Attach to chat**
copies a snapshot into the current draft for you to edit or remove before sending.
Notes are never added automatically to agent context.

Run `pnpm test:notes` with Playwright Chromium installed. The suite covers SQLite
revision checks, draft recovery, right-panel behavior and the chat-to-note round trip.
Open panels refresh every 10 seconds while visible and on window focus. If another
client edits the same note, save your draft as a new note or use the server version.

## Per-thread orchestration (MCP)

`orchestrator_capabilities` reports support via `features.orchestration`, not whether the current
thread has enabled it. The four session tools now use `orchestrator_` instead of `orchestra_`.

`pnpm run setup` applies `patches/orchestra-server.patch` to the pinned T3 source. Run
`pnpm test:orchestra` before rebuilding. No environment flag, server-wide limit, scheduler,
UI change, or separate worker launcher is required. Installing the patch does not restart a server.

1. On request, pass `orchestrate: true` to `t3_thread_launch` (new top-level thread) or
   `t3_thread_configure` (existing top-level thread). Read the flag with `t3_thread_configure`.
   `orchestrate: false` disables the mode without deleting settings, the brief, or the board.
2. In that thread, call `orchestrator_configure` with the user's agreed limits. Example, not defaults:

   ```json
   {
     "maxConcurrent": 3,
     "models": [
       { "instanceId": "pi", "model": "rawroute/gpt-6.2-sol", "options": { "thinking": "low" }, "maxConcurrent": 2 },
       { "instanceId": "pi", "model": "rawroute/gpt-6.2-sol", "options": { "thinking": "high" }, "maxConcurrent": 1 }
     ]
   }
   ```

   `{}` reads settings, active counts and remaining capacity. A write returns the updated snapshot.
   Omitted variants stay. Send a variant with `remove: true` to remove it. Lowering a limit does not stop workers.
3. Start one worker per native `delegate_task` call. Use `target.providerInstanceId` for the configured
   `instanceId`, and matching `target.model` and `target.options`. The resolved selection, including
   inherited thinking level, is checked before registration. Unconfigured sessions, unlisted variants
   and exhausted limits return errors instead of queuing. The main agent decides what to start next.
   These limits govern `delegate_task`, not independent threads or a provider's own internal tools.

The following tools use the calling thread only. All accept `{}` to read:

- `orchestrator_brief`: replace Markdown using `content` or add text with `append`, not both.
- `orchestrator_board`: send `tasks` to add or update entries by `id`. A new item needs `title`.
  `workerTaskIds` links native task IDs; `dependsOn` records board IDs without scheduling work.
  The main agent verifies results and changes status; a worker's completion never closes an item.
- `orchestrator_team`: read the latest task per delegated worker from T3, with optional `activeOnly`,
  `status` (array), `model`, or `summaryOnly`. Duration and token usage depend on native data.
  Use T3 completion notifications, not polling.

Session data lives in `orchestra_sessions` in T3's SQLite database. Native T3 remains the source of
worker state; checks and registrations are serialized per thread within the serving T3 process.
