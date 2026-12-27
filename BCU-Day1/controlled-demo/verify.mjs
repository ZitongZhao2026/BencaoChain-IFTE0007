// Reproduce the candidate VM, then verify the archived RPC inputs, outputs and hashes offline.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {keccak256,toQuantity as hex,toBeHex} from 'ethers';
import {summary as s,baseline,d,initial,propose,limits} from './stages.mjs';
import {history} from './audit.mjs';
import {plan,providers,stages,steps,checkState} from './policy.mjs';
import {layouts,roles,sha,handoff,creation,proof,compilation} from './prepare.mjs';
import {hosts,header,rpcCall,num} from './reads.mjs';
import {observation} from './observe.mjs';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
const load=f=>JSON.parse(read(f));
const ctx=initial(),p=propose(ctx,s.anchor,ctx.deployNonce);
assert.equal(ctx.deployNonce,13);assert.equal(ctx.verifierNonce,1);
assert.equal(s.candidate.initHash,keccak256(creation));assert.deepEqual(s.hosts,hosts);
const vm=(...args)=>JSON.parse(execFileSync(process.execPath,['rehearse.mjs','13','1',...args],{cwd:new URL('.',import.meta.url),encoding:'utf8',maxBuffer:2000000}));
const model=vm();assert.deepEqual(model,load('evidence/candidate-model.json'));
const fixture=vm('--fixture');assert.equal(fixture.mode,'VM_OVERRIDES_ONLY');
const pivot=s.counterfactual.anchor;
const nodes={};
for(const name of providers){
 const rows=load(baseline+'/'+name+'.json');
 for(const [i,x] of rows.entries()){
  assert(x.request.id===i+1&&x.response.id===x.request.id&&x.status===200&&!x.error&&!x.response.error&&x.at>=s.start&&x.end<=s.finish);
  assert(['eth_chainId','eth_getBlockByHash','eth_getBlockByNumber','eth_getBalance','eth_getCode','eth_getTransactionCount','eth_gasPrice','eth_estimateGas','eth_call'].includes(x.request.method));
 }
 const find=(method,...params)=>{
  const items=rows.filter(x=>x.request.method===method&&JSON.stringify(x.request.params)===JSON.stringify(params));
  assert(items.length,'missing archived '+method);
  const result=items[0].response.result;
  for(const row of items)assert.deepEqual(row.response.result,result);
  return result;
 };
 assert.equal(find('eth_chainId'),hex(11155111));
 for(const h of [s.anchor,pivot]){
  assert.deepEqual(header(find('eth_getBlockByNumber',hex(h.number),false)),h);
  assert.deepEqual(header(find('eth_getBlockByHash',h.hash,false)),h);
 }
 const h=header(find('eth_getBlockByHash',pivot.parentHash,false)),parent=header(find('eth_getBlockByHash',h.parentHash,false));
 assert(parent.number+1===h.number&&h.number+1===pivot.number&&h.hash===pivot.parentHash&&h.parentHash===parent.hash);
 const tag=hex(s.anchor.number);
 for(const t of [tag,'latest','pending']){
  for(const [a,n,b] of [[roles.nct,13,s.accounts.nct.balance],[roles.verifier,1,s.accounts.verifier.balance],[d.t,0,'0'],[d.g,0,'0']]){
   assert.equal(find('eth_getCode',a,t),'0x');assert.equal(num(find('eth_getTransactionCount',a,t)),n);
   assert.equal(BigInt(find('eth_getBalance',a,t)),BigInt(b));
  }
  assert.equal(find('eth_call',rpcCall(p),t),d.gateCode);
 }
 const est=rpcCall(p);delete est.gas;
 assert.equal(num(find('eth_estimateGas',est,tag)),s.quotes[name].estimate);
 assert.equal(num(find('eth_gasPrice')),s.quotes[name].quote);
 const approval={...h,evidence:plan('approve',d,14,limits[2],parent).evidence};
 const layer=structuredClone(fixture.overrides);
 for(const [key,v] of Object.entries({approvedAt:h.time,approvalBlock:h.number,expires:h.time+1800,approvalEvidence:approval.evidence})){
  const slot=layouts.gate.storage.find(i=>i.label===key);
  layer.approved[d.g].state[toBeHex(BigInt(slot.slot),32)]=toBeHex(BigInt(v),32);
 }
 const views=[];
 for(const i of [1,2,3]){
  const state=layer[stages[i-1]],view=observation(d,stages[i-1],approval);
  const tx=rpcCall(plan(steps[i],d,[13,1,14,15][i],limits[i],h,i===3?approval:null));
  const call=input=>find('eth_call',input,hex(pivot.number),state);
  assert.equal(call(view.input),view.expected);assert.equal(view.hash,s.counterfactual.nodes[name][steps[i]].stateDigest);
  if(i===3)assert.equal(call({...tx,data:handoff.encodeFunctionData('checkExecution',[...handoff.decodeFunctionData('executeAlice',tx.data)])}),handoff.encodeFunctionResult('checkExecution',[true]));
  assert.equal(call(tx),'0x');views.push(checkState(d,stages[i-1],approval).length);
 }
 nodes[name]={reads:rows.length,deployRuntimeMatches:3,virtualChecks:views,virtualExecuteCheck:true};
}
assert.equal(limits[0],Math.ceil(Math.max(...Object.values(s.quotes).map(r=>r.estimate))*1.2));
console.log(JSON.stringify({mode:'OFFLINE_ARCHIVE_REPLAY',baseline,history:history(),compiler:compilation.compiler,proof,proposal:{...p,data:undefined,initHash:keccak256(p.data)},nodes,modelStops:model.checks.length,approvalGranted:false,transactionsSent:0},null,2));
