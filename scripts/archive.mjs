import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { selectCliRuntimeExternalDependencies } from '../t3code/scripts/lib/cli-external-packages.ts';

if (process.platform !== 'linux' || !process.report.getReport().header.glibcVersionRuntime)
  throw new Error('Build on Linux with glibc');
const server = 't3code/apps/server';
const dependencies = JSON.parse(fs.readFileSync(server + '/package.json')).dependencies;
const version = execFileSync(process.execPath, [server + '/dist/bin.mjs', '--version'], { encoding: 'utf8' }).trim();
const match = /^t3 v(\d+\.\d+\.\d+)-c\.[1-9]\d*$/.exec(version);
if (!match) throw new Error('Build a community version (X.Y.Z-c.N) before packaging.');
const ref = 'refs/tags/v' + match[1];
const refs = execFileSync('git', ['ls-remote', '--exit-code', 'https://github.com/pingdotgg/t3code.git',
  ref, ref + '^{}'], { encoding: 'utf8', timeout: 30_000 }).trim().split('\n');
const upstream = (refs.find(line => line.endsWith('\t' + ref + '^{}')) ?? refs[0]).split('\t')[0];
const pin = execFileSync('git', ['rev-parse', ':t3code'], { encoding: 'utf8' }).trim();
const checkout = execFileSync('git', ['-C', 't3code', 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (checkout !== pin || pin !== upstream)
  throw new Error(`Community build ${version} must use the official stable tag v${match[1]}.`);
const stage = fs.mkdtempSync(path.resolve('.archive-'));
const asset = path.resolve('t3-linux-' + process.arch + '.tar.gz');
try {
  fs.cpSync(server + '/dist', stage, { recursive: true, filter: file => !file.endsWith('.map') });
  fs.copyFileSync('t3code/LICENSE', stage + '/LICENSE');
  // Retain pnpm's per-package dependency boundaries, without its workspace links or caches.
  const store = fs.realpathSync('t3code/node_modules/.pnpm');
  const copied = new Set();
  function link(source, destination) {
    const target = fs.realpathSync(source);
    const relative = path.relative(store, target);
    if (relative.startsWith('..')) throw new Error('Unexpected dependency: ' + target);
    const local = path.join(stage, 'node_modules/.pnpm', relative);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.symlinkSync(path.relative(path.dirname(destination), local), destination);
    const group = relative.split('/')[0];
    if (copied.has(group)) return;
    copied.add(group);
    const dir = path.join(store, group);
    const out = path.join(stage, 'node_modules/.pnpm', group);
    fs.cpSync(dir, out, { recursive: true, filter(file) {
      if (path.basename(file) === '.bin') return false;
      if (!fs.lstatSync(file).isSymbolicLink()) return true;
      link(file, path.join(out, path.relative(dir, file)));
      return false;
    } });
  }
  for (const name of Object.keys(selectCliRuntimeExternalDependencies(dependencies)))
    link(server + '/node_modules/' + name, stage + '/node_modules/' + name);
  execFileSync(process.execPath, [stage + '/bin.mjs', '--version'], { stdio: 'inherit' });
  execFileSync('tar', ['-czf', asset, '-C', stage, '.']);
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
