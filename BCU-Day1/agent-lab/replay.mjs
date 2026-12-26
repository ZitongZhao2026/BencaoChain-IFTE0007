// Deterministic replay of previously selected tools. No model service required.
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {root} from './io.mjs';
function tool(name,args,exit=0){
  const r=spawnSync(process.execPath,[name+'.mjs',...args],{cwd:root,encoding:'utf8'});
  assert.equal(r.status,exit,r.stderr.slice(-900));
  const last=JSON.parse(r.stdout.trim().split('\n').at(-1));
  console.log(name,last.tool??last.status);
  return r.stdout.split('\n')[0];
}
const run=tool('evidence',['batch']);
console.log(run);
tool('evidence',['M-17',run]);
tool('inspect',[run]);
tool('review',[run,'Alice','8','12'],2);
tool('review',[run,'Alice','12','8']);
tool('mock',[run]);
tool('simulate',[run]);
tool('test',[run]);
tool('seal',[run]);
