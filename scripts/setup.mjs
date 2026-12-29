import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const sub = (...args) => git("-C", "t3code", ...args);
const pin = git("rev-parse", ":t3code");
const paths = [
  "apps/web", "apps/server", "packages", "patches", "scripts/lib",
  "assets/prod", "native/libghostty-vt", "native/resource-monitor", "third-party-licenses",
  "infra/task-cache/src", "oxlint-plugin-t3code",
];

// Configure sparse checkout before materializing the pinned submodule revision.
git("submodule", "init", "--", "t3code");
if (!existsSync("t3code/.git")) {
  const url = git("config", "submodule.t3code.url");
  git("clone", "--no-checkout", "--depth=1", "--filter=blob:none", "--", url, "t3code");
  sub("sparse-checkout", "set", "--cone", ...paths);
  if (sub("rev-parse", "HEAD") !== pin) {
    sub("fetch", "--depth=1", "--filter=blob:none", "origin", pin);
  }
  sub("checkout", "--detach", pin);
  git("submodule", "absorbgitdirs", "t3code");
} else {
  if (sub("rev-parse", "HEAD") !== pin) {
    throw new Error(`Expected t3code at ${pin}. Check local changes before switching revisions.`);
  }
  if (sub("config", "--default=false", "--get", "core.sparseCheckout") === "true") {
    sub("sparse-checkout", "add", ...paths);
  }
}

const missing = [];
for (const name of [
  "openai-transcription", "web-cli-build", "pwa-window-controls", "community-branding",
  "keybinding-sequences",
  "project-notes-server", "project-notes-web", "project-notes-chat",
]) {
  const file = `../patches/${name}.patch`;
  const applied = spawnSync("git", ["apply", "--reverse", "--check", file], { cwd: "t3code" });
  if (applied.status !== 0) missing.push(file);
}

if (existsSync("t3code/apps/server/src/orchestra/Sessions.ts")) {
  throw new Error("Legacy patches detected. Follow README → Upgrading an existing checkout.");
}
// Patches can share context; apply them in order, never forcing a local change.
for (const file of missing) {
  if (spawnSync("git", ["apply", "--check", file], { cwd: "t3code" }).status !== 0)
    throw new Error(`Cannot apply ${file}. Follow README → Upgrading an existing checkout.`);
  sub("apply",file);
}

// Include workspace dependencies of the two apps, plus build and check tooling only.
execFileSync("pnpm", [
  "--filter", "@t3tools/monorepo", "--filter", "@t3tools/oxlint-plugin-t3code",
  "--filter", "@t3tools/web...", "--filter", "t3...", "install", "--frozen-lockfile",
], { cwd: "t3code", stdio: "inherit", env: { ...process.env, VP_GIT_HOOKS: "0" } });
