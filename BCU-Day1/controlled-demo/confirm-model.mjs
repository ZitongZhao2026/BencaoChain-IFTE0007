// Check that each remote eth_call actually loaded the candidate bytecode and modeled pre-state.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {toQuantity as hex,keccak256} from 'ethers';
import {expectedDeployment,sha,handoff} from './prepare.mjs';
import {providers} from './policy.mjs';
import {header,reader} from './reads.mjs';
import {observation} from './observe.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const folder='evidence/read-1798245330034/';
const read=n=>fs.readFileSync(folder+n+'.json','utf8');
const info=JSON.parse(read('summary')),d=expectedDeployment(info.accounts.nct.nonce);
const anchor=info.counterfactual.anchor,tag=hex(anchor.number);
assert(info.passed&&d.g===info.candidate.gate&&d.t===info.candidate.token);
const logs={},out={scope:'HISTORICAL_MODEL_CHECK_ONLY',wallet:false,approval:false,pass:false,checks:{}};
const live=process.argv[2]==='--read-only';const dest=live?'evidence/proof-'+Date.now():process.argv[2];
assert(/^evidence\/proof-\d+$/.test(dest));
if(live)fs.mkdirSync(dest,{mode:0o700});
const results=await Promise.allSettled(providers.map(async name=>{
 const source=read(name);assert.equal(sha(source),info.logHashes[name]);
 const archive=JSON.parse(source);
 const calls=archive.filter(x=>x.request.method==='eth_call'&&x.request.params.length===3);
 assert.equal(calls.length,3);
 const h=archive.find(x=>x.request.method==='eth_getBlockByHash'&&x.request.params[0]===anchor.parentHash).response.result;
 const approval={...header(h),evidence:Object.values(calls[2].request.params[2][d.g].state).find(s=>BigInt(s)>2n**160n)};
 const checks=out.checks[name]=[],log=logs[name]=live?[]:JSON.parse(fs.readFileSync(dest+'/'+name+'.json'));
 const ask=live?reader(name,log):async (method,...params)=>{
  const e=log.find(x=>x.request.method===method&&JSON.stringify(x.request.params)===JSON.stringify(params)&&x.response?.result!=null);
  assert(e,'missing response');return e.response.result;
 };
 assert.equal(await ask('eth_chainId'),'0xaa36a7');
 assert.deepEqual(header(await ask('eth_getBlockByNumber',tag,false)),anchor);
 for(const [i,stage] of ['created','backed','approved'].entries()){
  const [tx,b,state]=calls[i].request.params;
  assert.equal(b,tag);assert.equal(calls[i].response.result,'0x');
  assert.equal(keccak256(state[d.g].code),d.gateCodeHash);assert.equal(keccak256(state[d.t].code),d.tokenCodeHash);
  const view=observation(d,stage,approval);
  const res=await ask('eth_call',view.input,b,state);
  assert.equal(keccak256(res),view.hash,'unexpected virtual state or missing override');
  checks.push({stage,matched:91,digest:view.hash});
  if(i===2){
   const data=handoff.encodeFunctionData('checkExecution',[...handoff.decodeFunctionData('executeAlice',tx.data)]);
   const ok=await ask('eth_call',{...tx,data},b,state);assert.equal(ok,handoff.encodeFunctionResult('checkExecution',[true]));
   checks.push({checkExecution:true});
  }
 }
}));
for(const [i,r] of results.entries())if(r.status==='rejected')console.error(providers[i],r.reason.message.slice(0,180));
out.pass=results.every(x=>x.status==='fulfilled');
if(live)for(const [key,val] of Object.entries({...logs,summary:out}))fs.writeFileSync(dest+'/'+key+'.json',JSON.stringify(val,null,2)+'\n',{flag:'wx'});
console.log(dest,JSON.stringify(out.checks.publicnode),out.pass);assert(out.pass);
