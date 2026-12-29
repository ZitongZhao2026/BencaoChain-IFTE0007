// In-process EVM, synthetic senders and time. No RPC, signing or private keys.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const root=new URL('../../../BCU-Day1/',import.meta.url),req=createRequire(new URL('package.json',root));
const {VM}=req('@ethereumjs/vm'),{Common,Hardfork}=req('@ethereumjs/common'),{Block}=req('@ethereumjs/block'),
 {Address,bytesToHex,hexToBytes}=req('@ethereumjs/util'),solc=req('solc'),
 {Interface,concat,id,AbiCoder,keccak256}=req('ethers');
const read=u=>fs.readFileSync(u,'utf8'),life=read(new URL('LocalControls/lifecycle/Lifecycle.sol',root));
const sourceHash=createHash('sha256').update(life).digest('hex');
assert.equal(sourceHash,'ff6b13e2e0721db30b805d1fc74be31927a73a030d2098b260c6b56e191475d6');
const sources={'Lifecycle.sol':{content:life},'BatchLab.sol':{content:read(new URL('BatchLab.sol',import.meta.url))}};
const out=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources,settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}}),{import:n=>{
 assert(n.startsWith('@openzeppelin/')&&!n.includes('..'));return {contents:read(new URL('node_modules/'+n,root))};
}}));
assert.deepEqual(out.errors?.filter(e=>e.severity==='error')??[],[]);
const lab=out.contracts['BatchLab.sol'].BatchLab,g=new Interface(lab.abi),l=new Interface(out.contracts['Lifecycle.sol'].Lifecycle.abi);
const common=Common.custom({chainId:31337},{hardfork:Hardfork.Shanghai}),vm=await VM.create({common});
const roles=Object.fromEntries(['Operator','Reviewer','Verifier','Alice','Bob','Carol','Buyer'].map((k,i)=>[k,'0x'+String(1001+i).padStart(40,'0')]));
const {Operator,Reviewer,Verifier,Alice,Bob,Carol,Buyer}=roles,trace=[],coder=AbiCoder.defaultAbiCoder();
const schedule=id('Lab B: Alice 12/8 Bob 12/17 Carol 12/14'),proof=id('Lab B v1: four by 25; four by 5000; 30000'),epoch=1800000000;
let height=1,gate,token;
async function call(from,to,data,expected=null){
 await vm.evm.journal.cleanup();vm.stateManager.originalStorageCache.clear();
 const caller=Address.fromString(from),block=Block.fromBlockData({header:{number:BigInt(height),timestamp:BigInt(epoch+height),gasLimit:60000000n,baseFeePerGas:1n}},{common});
 const r=await vm.evm.runCall({caller,origin:caller,block,...(to?{to:Address.fromString(to)}:{}),gasPrice:1000000000n,gasLimit:50000000n,data:hexToBytes(data)});
 const x=r.execResult,raw=bytesToHex(x.returnValue),reason=x.exceptionError?(raw.startsWith('0x08c379a0')?g.parseError(raw).args[0]:x.exceptionError.error):null;
 assert.equal(reason,expected);
 const logs=(x.logs??[]).map(([a,t,b])=>{const e=(bytesToHex(a).toLowerCase()===gate?.toLowerCase()?g:l).parseLog({topics:t.map(v=>bytesToHex(v)),data:bytesToHex(b)});return [e.name,...e.args.map(String)]});
 return {raw,reason,logs,created:r.createdAddress?.toString()};
}
const deployment=await call(Operator,null,concat(['0x'+lab.evm.bytecode.object,g.encodeDeploy([Reviewer,Verifier,[Alice,Carol,Bob,Buyer],schedule,proof])]));
gate=deployment.created;
async function view(abi,name,...args){
 const r=await call(Buyer,abi===g?gate:token,abi.encodeFunctionData(name,args));
 return abi.decodeFunctionResult(name,r.raw);
}
token=(await view(g,'token'))[0];
assert.equal((await view(l,'issuer'))[0].toLowerCase(),gate);
assert.equal((await view(l,'verifier'))[0],Verifier);
const expiry=epoch+901;
height++;
const backing=await call(Verifier,token,l.encodeFunctionData('attest',[Array(4).fill(25),Array(4).fill(5000),30000,proof,expiry]));
assert.deepEqual(backing.logs,[['Evidence',proof,'75',String(expiry)]]);
const people=['Alice','Bob','Carol'],ids=[],calls=[];
for(const [i,n] of people.entries()){
 const [key,data]=await view(g,'proposal',roles[n]);ids.push(key);calls.push(data);
 assert.equal(key,keccak256(coder.encode(['uint256','address','address','uint256','bytes'],[31337,gate,token,0,data])));
 const args=l.decodeFunctionData('issue',data);
 assert.deepEqual([...args],[roles[n],12n,[8n,17n,14n][i],args[3],schedule,proof,1n,BigInt(expiry)]);
}
assert.equal(new Set(ids).size,3);
async function state(){
 const balances=[],approvals=[];
 for(const [i,n] of people.entries()){
  const a=roles[n],pair=[];
  for(const k of [101,102]){
   pair.push(Number((await view(l,'balanceOf',a,k))[0]));
   assert.equal((await view(l,'locked',a,k))[0],0n);
  }
  balances.push(pair);
  const spent=(await view(g,'spent',ids[i]))[0];
  assert.equal((await view(l,'used',l.decodeFunctionData('issue',calls[i])[3]))[0],spent);
  approvals.push([Number((await view(g,'approvedAt',ids[i]))[0]),spent]);
 }
 const cumulative=Number((await view(l,'cumulative'))[0]);
 assert.equal(cumulative,balances.flat().reduce((a,b)=>a+b));
 return {balances,cumulative,approvals};
}
async function step(action,i,idx=i,expected=null){
 height++;const before=await state(),from=action==='approve'?Reviewer:Operator;
 const r=await call(from,gate,g.encodeFunctionData(action,[roles[people[i]],ids[idx]]),expected),after=await state();
 const want=structuredClone(before);
 if(expected)assert.equal(r.logs.length,0);
 else if(action==='approve'){
  assert.deepEqual(r.logs,[['TestApproval',ids[i],Reviewer,calls[i]]]);want.approvals[i]=[height,false];
 }else{
  assert.deepEqual(r.logs.map(x=>x[0]),['TransferSingle','TransferSingle','Issued','TestExecution']);
  const w=[8,17,14][i];want.balances[i]=[12,w];want.cumulative+=12+w;want.approvals[i][1]=true;
  assert.deepEqual(r.logs[2],['Issued',l.decodeFunctionData('issue',calls[i])[3],roles[people[i]],'12',String(w)]);
  assert.deepEqual(r.logs[3],['TestExecution',ids[i],String(want.cumulative)]);
 }
 assert.deepEqual(after,want);
 trace.push({height,action,from,holder:people[i],key:ids[idx],expected:expected??'pass',observed:r.reason??'pass',logs:r.logs,before,after});
}
await step('execute',0,0,'no prior approval');
await step('approve',0);await step('execute',1,0,'different call');await step('execute',0);
for(const i of [1,2]){await step('approve',i);await step('execute',i)}
await step('execute',2,2,'consumed');
const final=await state();assert.equal(final.cumulative,75);assert.deepEqual(final.balances,[[12,8],[12,17],[12,14]]);
console.log(JSON.stringify({scope:'Local EVM only, simulated approval identities',sourceHash,roles,epoch,gate,token,schedule,proof,expiry,backing:backing.logs,people,ids,trace,final},null,2));
