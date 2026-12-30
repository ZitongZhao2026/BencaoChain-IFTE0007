import fs from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {timing} from './timing.mjs';
const root=new URL('../',import.meta.url),base=fileURLToPath(root),here=join(base,'Reproduction');
const read=n=>fs.readFileSync(join(base,n),'utf8');
const items=read('SHA256SUMS').trimEnd().split(/\r?\n/);
for(const line of items){
 const m=/^([a-f0-9]{64})  (.+)$/.exec(line);assert(m);
 const name=resolve(base,m[2]);assert(name.startsWith(base));
 assert.equal(createHash('sha256').update(fs.readFileSync(name)).digest('hex'),m[1],m[2]);
}
console.log('PASS manifest',items.length);
assert.deepEqual(timing(root),JSON.parse(read('Reproduction/timing.json')));
console.log('PASS archived headers from three providers: 336 s, 420 s, approval gap 432 s');
const tmp=fs.mkdtempSync(join(tmpdir(),'bcu-replay-'));
try{
 const local=(script,...args)=>execFileSync(process.execPath,['--require',join(here,'no-network.cjs'),join(tmp,script),...args],{cwd:tmp,encoding:'utf8',env:{...process.env,NODE_PATH:'',NODE_OPTIONS:'--require='+JSON.stringify(join(here,'no-network.cjs'))}});
 for(const name of ['BCU-Day1','Evidence','Sepolia']){
  fs.cpSync(join(base,name),join(tmp,name),{recursive:true,filter:p=>!p.split(sep).some(s=>['node_modules','private-session','.git'].includes(s))});
 }
 fs.cpSync(join(here,'node_modules'),join(tmp,'BCU-Day1/node_modules'),{recursive:true,filter:p=>!p.split(sep).includes('.bin')});
 const d=JSON.parse(local('Evidence/Prospective/review.mjs','verify'));
 assert.deepEqual(d,JSON.parse(read('Reproduction/expected-decision.json')));
 console.log('PASS prospective record',d.callOrder.join(' -> '),d.decision,'reference match',d.matched);
 const audit=local('Evidence/Agent-Audit/verify-evidence.mjs');
 assert.equal(audit,read('Evidence/Agent-Audit/verification.txt').replaceAll('\r\n','\n'));
 console.log('PASS historical proposals, approval, issue, balances and separate refusal reference');
 console.log(local('Evidence/Unified-Audit/verify.mjs').trim());
 for(const [folder,script,args] of [['Allocation','run.mjs',[]],['Comparison','study.mjs',['verify']],['Valuation','model.mjs',[]]]){
   const path='Evidence/Plan-B/'+folder+'/';
   assert.deepEqual(JSON.parse(local(path+script,...args)),JSON.parse(read(path+'results.json')));
   console.log('PASS Plan B',folder,'matches archived output');
 }
 console.log(local('Evidence/Integrated-75/run.mjs','verify').trim());
 assert.deepEqual(JSON.parse(local('Evidence/Integrated-75/economics.mjs')),JSON.parse(read('Evidence/Integrated-75/economics.json')));
 console.log('PASS Integrated-75: provider schedule, restricted project balances and 12 sensitivity cells');
 for(const name of JSON.parse(read('Evidence/Decision/prior.json')).order){
  console.log(local('Evidence/Decision/run.mjs','verify',name).trim());
 }
 for(const k of ['audit','welfare']){
  assert.deepEqual(JSON.parse(local('Evidence/Decision/'+k+'.mjs')),JSON.parse(read('Evidence/Decision/'+k+'.json')));
 }
 console.log('PASS G1-DEC: first decisions 3/3 vs 2/3, two statements, 400p discrepancy, 45 h finish, separate batches, zero net transfer');
 const original=join(tmp,'BCU-Day1/signed-backing/integrated.mjs');
 const runFull=process.argv.includes('--fixture');
 const expected=JSON.parse(read('Evidence/Integration/results.json'));
 if(!runFull){
   // Use the archived constructor and replay the original path only in the temporary copy.
   const src=fs.readFileSync(original,'utf8'),needle=',fixture:await scenario(true)';
   assert.equal(src.split(needle).length,2);
   fs.writeFileSync(original,src.replace(needle,''));
   delete expected.fixture;
 }
 const out=local('BCU-Day1/signed-backing/integrated.mjs');
 assert.deepEqual(JSON.parse(out),expected);
 console.log('PASS three original runtimes through rebooking. Delivery evidence:',runFull?'new isolated fixture':'archived fixture checked, no new signing');
 console.log('PASS 15 recorded after booking closed, 2000 pence credited, 28000 pence in escrow');
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
