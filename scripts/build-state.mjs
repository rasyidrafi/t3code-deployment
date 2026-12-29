import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const dist = 't3code/apps/server/dist';
export const marker = 't3code/apps/server/dist/.community-build.json';
function digest(files) {
  const hash = createHash('sha256');
  for (const file of files.sort()) {
    const bytes = fs.readFileSync(file);
    hash.update(JSON.stringify([file, bytes.length])).update(bytes);
  }
  return hash.digest('hex');
}
export function fingerprint() {
  const git = (...args) => execFileSync('git', ['-C','t3code', ...args], {encoding:'utf8',maxBuffer:64*1024*1024});
  if (fs.existsSync('t3code/apps/server/src/orchestra/Sessions.ts')) throw new Error('Remove obsolete patches before building. See README.');
  for (const file of fs.readdirSync('patches').filter(name => name.endsWith('.patch')))
    git('apply','--reverse','--check',`../patches/${file}`);
  const extra = git('ls-files','--others','--exclude-standard','-z').split('\0').filter(Boolean);
  const files = ['package.json',...['patches','scripts'].flatMap(dir => fs.readdirSync(dir).map(name=>`${dir}/${name}`)), ...extra.map(name=>`t3code/${name}`)];
  return createHash('sha256').update(git('rev-parse','HEAD')).update(git('diff','--binary','HEAD')).update(digest(files)).digest('hex');
}
export function outputDigest() {
  return digest(fs.readdirSync(dist,{recursive:true}).map(name=>path.join(dist,name))
    .filter(file=>file!==marker && fs.statSync(file).isFile()));
}
export function validateClient(root) {
  const client = path.join(root,'client');
  const html = fs.readFileSync(path.join(client,'index.html'),'utf8');
  const assets = [...html.matchAll(/(?:src|href)=["'](?:\.\/|\/)?(assets\/[^"'?#]+)/g)];
  if (!assets.some(m=>m[1].endsWith('.js'))) throw new Error('Missing client entry script');
  for (const file of ['manifest.webmanifest','third-party-licenses.json',...assets.map(m=>m[1])]) {
    if (!fs.statSync(path.join(client,file)).size) throw new Error(`Empty client asset: ${file}`);
  }
}

export function retainAssets(previousClient, client) {
    const assets = path.join(previousClient, 'assets');
    const previousManifest = path.join(previousClient, 'compat-assets.json');
    const inherited = new Set(fs.existsSync(previousManifest)
      ? JSON.parse(fs.readFileSync(previousManifest, 'utf8')) : []);
    const retained = [];
    for (const entry of fs.readdirSync(assets, { recursive:true, withFileTypes: true })) {
      const name = path.relative(assets, path.join(entry.parentPath,entry.name));
      if (!entry.isFile() || inherited.has(name) || name.endsWith('.map')) continue;
      const target = path.join(client, 'assets', name);
      if (fs.existsSync(target)) continue;
      fs.mkdirSync(path.dirname(target), {recursive:true});
      fs.copyFileSync(path.join(assets, name), target, fs.constants.COPYFILE_EXCL);
      retained.push(name);
    }
    fs.writeFileSync(path.join(client, 'compat-assets.json'), JSON.stringify(retained));
    return retained;
}
