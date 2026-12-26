import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
export const root=fileURLToPath(new URL('.',import.meta.url));
export const file=f=>path.join(root,f);
export const read=f=>JSON.parse(fs.readFileSync(file(f)));
export const sha=f=>createHash('sha256').update(fs.readFileSync(file(f))).digest('hex');
export const json=o=>JSON.stringify(o,(_,v)=>typeof v==='bigint'?v.toString():v,2)+'\n';
export function save(f,o) {
  const fd=fs.openSync(file(f),'wx',0o600);
  try { fs.writeFileSync(fd,typeof o==='string'?o:json(o)); fs.fsyncSync(fd); }
  finally {fs.closeSync(fd);}
}
export function session(id){
  assert.match(id,/^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z$/);
  const rel='runs/'+id+'/';
  assert(fs.lstatSync(file(rel.slice(0,-1))).isDirectory());
  function log(tool,args,output) {
    const record={utc:new Date().toISOString(),tool,args,output};
    fs.appendFileSync(file(rel+'tools.jsonl'),JSON.stringify(record)+'\n',{mode:0o600});
    console.log(JSON.stringify(record));
  }
  return {rel,get:f=>read(rel+f),put:(f,o)=>save(rel+f,o),log};
}
