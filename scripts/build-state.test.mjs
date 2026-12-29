import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { retainAssets, validateClient } from './build-state.mjs';

test('checks the client entry before archiving and retains exactly one prior asset tree', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'community-build-'));
  t.after(() => fs.rmSync(root, {recursive:true,force:true}));
  const client = path.join(root,'client');
  const old = path.join(root,'old');
  const write = (dir, name, value) => {
    const file = path.join(dir,name);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    fs.writeFileSync(file,value);
  };
  assert.throws(() => validateClient(root));
  write(client,'index.html','<script src="/assets/app.js"></script>');
  write(client,'manifest.webmanifest','{}');
  write(client,'third-party-licenses.json','[]');
  assert.throws(() => validateClient(root));
  write(client,'assets/app.js','current');
  validateClient(root);
  write(old,'compat-assets.json','["old.js"]');
  for(const file of ['app.js','old.js','pdfjs-1/worker.wasm','font.woff2','file.js.map']) write(old,`assets/${file}`,'previous');
  assert.deepEqual(retainAssets(old,client).sort(),['font.woff2','pdfjs-1/worker.wasm']);
  assert.equal(fs.readFileSync(path.join(client,'assets/app.js'),'utf8'),'current');
  assert.equal(fs.readFileSync(path.join(client,'assets/pdfjs-1/worker.wasm'),'utf8'),'previous');
});
