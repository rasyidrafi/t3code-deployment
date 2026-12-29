import { accessSync, cpSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";

const web = "t3code/apps/web/dist";
const cli = "t3code/apps/server/dist";
for (const file of [`${web}/index.html`, `${web}/third-party-licenses.json`, `${cli}/bin.mjs`]) {
  accessSync(file);
}
rmSync(`${cli}/client`, { recursive: true, force: true });
cpSync(web, `${cli}/client`, { recursive: true });
// Keep legacy root icon requests on the community artwork as well.
cpSync(`${web}/community`, `${cli}/client`, {recursive:true});
execFileSync(process.execPath, [`${cli}/bin.mjs`, "--version"], { stdio: "inherit" });
