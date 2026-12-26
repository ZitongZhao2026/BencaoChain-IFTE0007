import fs from 'node:fs';
import assert from 'node:assert/strict';
import {session,file,sha,read} from './io.mjs';
const [tool,run]=process.argv.slice(2);
let id=run;
if(tool==='batch' && !run){
  id=new Date().toISOString().replace(/[:.]/g,'-');
  fs.mkdirSync(file('runs'),{recursive:true});fs.mkdirSync(file('runs/'+id));
  console.log(id);
}
const {get,put,log}=session(id);
assert(['batch','M-17'].includes(tool));
const src=tool==='batch'?'../lifecycle/batch.json':'../inputs/M-17.json';
if(tool!=='batch')assert.equal(get('batch.json').output.bulletin,tool);
const entry={src,sha256:sha(src),output:read(src)};
put(tool+'.json',entry); log('read-dated-evidence',[tool],entry);
