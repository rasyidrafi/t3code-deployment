import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const sub = (...args) => git("-C", "t3code", ...args);
const pin = git("rev-parse", ":t3code");
const paths = [
  "apps/web", "apps/server", "packages", "patches", "scripts/lib",
  "assets/prod", "native/libghostty-vt", "third-party-licenses",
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

for (const name of [
  "openai-transcription", "web-cli-build", "pwa-window-controls", "community-branding",
  "orchestra-server", "project-notes-server", "project-notes-web", "project-notes-chat",
  "apksim-device",
]) {
  const file = `../patches/${name}.patch`;
  const applied = spawnSync("git", ["apply", "--reverse", "--check", file], { cwd: "t3code" });
  if (applied.status !== 0) sub("apply", file);
}

// Include workspace dependencies of the two apps, plus build and check tooling only.
execFileSync("pnpm", [
  "--filter", "@t3tools/monorepo", "--filter", "@t3tools/oxlint-plugin-t3code",
  "--filter", "@t3tools/web...", "--filter", "t3...", "install", "--frozen-lockfile",
], { cwd: "t3code", stdio: "inherit", env: { ...process.env, VP_GIT_HOOKS: "0" } });
