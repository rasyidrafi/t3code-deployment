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

For a Linux glibc release, run `APP_VERSION=0.1.17-c.2 pnpm run build` in a clean checkout using the public example
environment, then run `node scripts/archive.mjs`. The archive task requires the
submodule pin to match the exact official stable tag, never a nightly or branch tip.
Publish the resulting
`t3-linux-<arch>.tar.gz` as a regular GitHub release tagged
`v<upstream version>-c.<revision>`. The archive includes the patched PWA
and platform runtime dependencies. Run with Node 26: `node bin.mjs serve`.
