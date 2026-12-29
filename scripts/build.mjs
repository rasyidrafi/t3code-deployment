import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fingerprint, marker, validateClient, outputDigest } from './build-state.mjs';

const tag = execFileSync('git', ['-C','t3code','tag','--points-at','HEAD'], {encoding:'utf8'})
  .split('\n').find(name => /^v\d+\.\d+\.\d+$/.test(name));
const version = process.env.APP_VERSION?.trim() || tag?.slice(1);
if (!version) throw new Error('Set APP_VERSION explicitly for this checkout.');
const source = fingerprint();
fs.rmSync(marker, {force:true});
for (const step of [['--run','build:web'], ['--run','build:cli'], ['scripts/bundle.mjs']]) {
  execFileSync(process.execPath, step, {stdio:'inherit', env:{...process.env, APP_VERSION: version}});
}
validateClient('t3code/apps/server/dist');
if (source !== fingerprint()) throw new Error('Sources changed during build. Rebuild.');
fs.writeFileSync(marker, JSON.stringify({source, output:outputDigest()}));
