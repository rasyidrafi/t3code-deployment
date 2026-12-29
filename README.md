# Community Code — web + CLI

Unofficial fork based on T3 Code. Not affiliated with, endorsed by, or maintained by T3 Tools, Inc.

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

## Upgrading an existing checkout

Before updating this repository, back up any ignored local files and inspect `git -C t3code status`.
Run `git -C t3code stash push --include-untracked -m "before community upgrade"` to preserve
old patches and local edits, then update the parent, run `git submodule update --init t3code`
and `pnpm run setup`. Inspect the stash and manually reapply only your personal edits;
do not pop the previous patch set. Ignored files such as `.env` stay in place.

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
to override the upstream default, e.g. `T3_OPENAI_TRANSCRIPTION_MODEL=whisper-1 pnpm start`.

For a Linux glibc release, install a current stable Rust toolchain with Cargo and a C compiler for the resource monitor. Run `APP_VERSION=0.1.18-c.3 pnpm run build` in a clean checkout using the public example
environment, then run `node scripts/archive.mjs`. For upgrades, extract the previous
trusted release and run `T3_PREVIOUS_CLIENT=/path/to/previous/client node scripts/archive.mjs`
instead. This keeps the previous frontend’s assets, including nested workers, WASM and fonts available to open tabs
without replacing the new entry point. Reload the tab to enable new UI features. The archive task requires the
submodule pin to match the exact official stable tag, never a nightly or branch tip.
Publish the resulting
`t3-linux-<arch>.tar.gz` as a regular GitHub release tagged
`v<upstream version>-c.<revision>`. The archive includes the patched PWA
and platform runtime dependencies. Run with Node 26: `node bin.mjs serve`.

## Optional keyboard shortcuts

In **Settings → Keybindings**, search for **Settings: Open**, **Model Picker: Toggle**
(upstream default `Mod+Shift+M`), or **Thread: Settle**. No defaults are changed.
`Mod` means Command on macOS and Ctrl elsewhere.

To assign a two-step shortcut, record a modified first key, release it, then press the
second key within 800 ms. For example, `mod+k backspace` shares its first step with the
command palette. Only an active sequence delays the standalone shortcut. Press Backspace
within the window to settle the thread, wait to open the palette, or press Escape to cancel.

## Project Notes

Open **Notes** in the right panel to create, search, edit and preview Markdown notes.
The active environment stores notes in its server database, not in the Git checkout.
Threads and worktrees belonging to the same T3 project share notes. Clients with access
to that project on the same server can read them; notes are not a private secrets vault.

Enter a plain title and press Enter to move to the Markdown body. Existing notes with a
leading `# Title` are migrated automatically. Named notes attach as `Title.md`.

Use **Save to Notes** on an AI response or selected response text to create a note.
**Attach to chat** adds a removable Markdown file to the current draft without pasting
the note into your prompt. Later edits to the note don't change the attached snapshot.
Notes are never added automatically to agent context.

Run `pnpm test:notes` with Playwright Chromium installed. The suite covers SQLite
revision checks, draft recovery, right-panel behavior and the chat-to-note round trip.
Open panels refresh every 10 seconds while visible and on window focus. If another
client edits the same note, save your draft as a new note or use the server version.
