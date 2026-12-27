// Offline only. Compiles the independent handoff, validates data and builds the review plan.
// No live provider, wallet, signing, transaction submission or deploy payload export.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import solc from 'solc';
import {AbiCoder,Interface,ZeroAddress,getAddress,getCreateAddress,id,keccak256,toUtf8Bytes} from 'ethers';
import {clearWindow} from '../LocalControls/maintenance.mjs';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
export const sha=t=>createHash('sha256').update(t).digest('hex');
const checked=(f,hash)=>{const t=read(f);assert.equal(sha(t),hash,f);return t};
export const batch=JSON.parse(checked('batch.json','12d652b8f8df4a0ff21ea362a0ca3ecd8f3805dd5a42981782d45e369e71ff5f'));
export const backing=JSON.parse(checked('backing.json','6e73f02eb2f180a1636b3f9dd83381286763cdbca9fbab30d1daee33c748f61b'));
export const roles=JSON.parse(checked('../sepolia-v3/verified-roles/2026-12-20/roles.json','6aa529798a12f8c4b37a8eb6da375a92e16b047ce6d3f54ec681c44a1c0332e0'));
const notice=JSON.parse(checked('../inputs/M-17.json','4891f7bef72b23b4f4d1377645762ba88ef2a463cb4440629923d95322fbe7ec'));
export const tokenSource=checked('../LocalControls/lifecycle/Lifecycle.sol','ff6b13e2e0721db30b805d1fc74be31927a73a030d2098b260c6b56e191475d6');
export const gateSource=checked('Handoff.sol','9f168a525254e711ca03b34bc0a528f4014c2675e61c9f080e6093b1ba4958d1');
export const adapterSource=checked('Backing.sol','9537a7122ab05707d41b9cefea5b1b035888a06e197a410c71351cfb31e9d07c');
const {chainId,...accounts}=roles;
const addresses=Object.values(accounts).map(getAddress);
assert(chainId===11155111 && batch.chainId===chainId && new Set(addresses).size===6 && !addresses.includes(ZeroAddress));
assert.equal(batch.id,backing.id);
assert(batch.synthetic && backing.synthetic && backing.version===1 && batch.asOf===backing.asOf);
assert(batch.bookEnd===backing.qualifiedFrom && batch.deliveryEnd===backing.qualifiedUntil &&
       batch.bookEnd===backing.expires && batch.tradeEnd===batch.issueBefore);
assert(clearWindow({...batch,bulletin:backing.bulletin},notice));
const oldBatch=JSON.parse(checked('../controlled-demo/batch.json','151029b9bbc9cd420231bd8cede938bc0cbd77cb8033f98ec76a40611b0ae0fc'));
assert.equal(batch.id,'G1-SIGNED-BACKING');assert.equal(batch.bookEnd,oldBatch.deliveryEnd);assert.deepEqual(batch.awards,[[12,8],[12,14],[12,17],[0,0]]);assert.equal(batch.specification.durationSeconds,3600);
assert(batch.id!==oldBatch.id && Date.parse(batch.bookEnd)>=Date.parse(oldBatch.deliveryEnd));
export const seconds=t=>Date.parse(t)/1000;
const times=[batch.asOf,batch.tradeEnd,batch.cancelEnd,batch.bookEnd,batch.deliveryEnd].map(seconds);
assert(times.every((n,i)=>Number.isSafeInteger(n) && (!i||n>times[i-1])));
const hours=backing.hours.map((h,i)=>Math.min(h,Math.floor(backing.bondPence[i]/backing.bondPerHour)));
const cap=Math.min(75,hours.reduce((a,b)=>a+b,0)-Math.max(...hours),Math.floor(backing.escrowPence/backing.usePerHour));
assert(cap===75 && batch.awards.flat().reduce((a,b)=>a+b,0)===cap);
assert.deepEqual(batch.awards[0],[12,8]);
export const batchID=id(batch.id);
export const schedule=keccak256(toUtf8Bytes(read('batch.json')));
export const proof=keccak256(toUtf8Bytes(JSON.stringify([schedule,backing,notice])));
export const fixed={approvalSeconds:1800,reviewSeconds:900,chainId,batchID,schedule,proof,issuer:roles.nct,verifier:roles.verifier,alice:roles.alice,
  base:12,reward:8,cap,escrowPence:30000,deadline:times[1],proofExpiry:times[3],gasLimit:1500000,
  maxFeePerGas:'2000000000',maxPriorityFeePerGas:'1000000000',maxCostWei:'3000000000000000'};
export const terms=['// SPDX-License-Identifier: MIT','pragma solidity 0.8.30;','abstract contract Terms {',
  ...Object.entries(accounts).map(([n,a])=>'address public constant '+n.toUpperCase()+' = '+a+';'),
  ...Object.entries({BATCH:batchID,SCHEDULE:schedule,PROOF:proof}).map(([n,h])=>'bytes32 public constant '+n+' = '+h+';'),
  ...['AS_OF','ISSUE_END','CANCEL_END','BOOK_END','DELIVERY_END'].map((n,i)=>'uint256 public constant '+n+' = '+times[i]+';'),
  'uint256 public constant PRICE_LIMIT = 2 gwei;','uint256 public constant PRIORITY_LIMIT = 1 gwei;',
  'uint256 public constant EXECUTE_GAS = 1500000;','}'].join('\n').replace(/public constant (CHEN|DAVID|BOB|AS_OF|ISSUE_END|BOOK_END|CANCEL_END|DELIVERY_END) =/g,'internal constant $1 =')+'\n';
assert(solc.version().startsWith('0.8.30+commit.73712a01'));
export const config={language:'Solidity',sources:{'Backing.sol':{content:adapterSource},'Handoff.sol':{content:gateSource},'Lifecycle.sol':{content:tokenSource},'Terms.sol':{content:terms}},
 settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object','evm.deployedBytecode.immutableReferences','storageLayout'],'':['ast']}}}};
const output=JSON.parse(solc.compile(JSON.stringify(config),{import:n=>{
  assert(n.startsWith('@openzeppelin/contracts/')&&!n.includes('..'));return {contents:read('../node_modules/'+n)}
}}));
for(const e of output.errors??[])if(e.severity==='error')throw Error(e.formattedMessage);
const token=output.contracts['Lifecycle.sol'].Lifecycle,gate=output.contracts['Handoff.sol'].Handoff;
const adapter=output.contracts['Backing.sol'].Backing;
export const backingInterface=new Interface(adapter.abi);
export const lifecycle=new Interface(token.abi), handoff=new Interface(gate.abi);
const coder=AbiCoder.defaultAbiCoder(), hash=(types,args)=>keccak256(coder.encode(types,args));
const sizes=art=>({initBytes:art.evm.bytecode.object.length/2,runtimeBytes:art.evm.deployedBytecode.object.length/2,
  creationHash:keccak256('0x'+art.evm.bytecode.object)});
for(const art of [gate,token,adapter]){const n=sizes(art);assert(n.initBytes<=49152 && n.runtimeBytes<=24576)}
assert.equal(sizes(token).creationHash,JSON.parse(read('../LocalControls/build.json')).coreBytecode);
export const compilation={compiler:solc.version(),evm:'shanghai',runs:200,gate:sizes(gate),adapter:sizes(adapter),token:sizes(token),
  sourceSHA256:sha(gateSource),termsSHA256:sha(terms),warnings:(output.errors??[]).map(x=>x.formattedMessage)};
export function bind(gateAddress,tokenRuntimeHash){
 const g=getAddress(gateAddress),a=getCreateAddress({from:g,nonce:1}),t=getCreateAddress({from:g,nonce:2});
 assert(![g,a,t].some(x=>[...addresses,ZeroAddress,'0x4600FA8b5ED2FfcFE04D976972242af8Db4431da'].includes(x)));
 const request=hash(['bytes32','uint256','address','address','address','uint256','uint256','uint256','uint256'],
   [batchID,chainId,g,t,roles.alice,101,12,102,8]);
 const inner=lifecycle.encodeFunctionData('issue',[roles.alice,12,8,request,schedule,proof,1,times[1]]);
 const intent=hash(['uint256','address','address','address','uint256','bytes32','bytes32','uint256','uint256','uint256'],
   [chainId,g,roles.nct,t,0,keccak256(inner),tokenRuntimeHash,fixed.maxFeePerGas,fixed.maxPriorityFeePerGas,fixed.gasLimit]);
 return {g,a,t,request,intent,inner};
}
export const dossier={status:'OFFLINE_PREPARATION_ONLY',walletAccess:false,executionAuthorized:false,
   independentOf:['G1-03','G1-COURSE-DEMO','G1-CONTROLLED-DEMO'],batch:batch.id,dates:batch,terms:fixed,
   budgetStatus:'PROPOSED_NOT_APPROVED',compilation,
   requiredOrder:['Verifier signs a scoped backing statement','NCT creates the gate, adapter and token with that statement',
   'NCT approves the exact intent in a separate block','NCT executes after verification of the prior approval'],
   expectedOnly:{before:{alice:[0,0],cumulative:0,available:75,claimed:false,used:false},after:{alice:[12,8],cumulative:20,available:55,claimed:true,used:true}},
   absent:['current node checks','wallet approval','receipts','actual post-state']};
// Reconstruct both expected runtime codes independently, including every Solidity immutable.
// No usable deployment address is assumed until a real human-approved creation is confirmed.
export const creation='0x'+gate.evm.bytecode.object;
export const layouts={token:token.storageLayout,gate:gate.storageLayout};
function runtime(art,source,contract,params){
 const rt=art.evm.deployedBytecode,buf=Buffer.from(rt.object,'hex');
 const nodes=output.sources[source].ast.nodes.find(x=>x.name===contract).nodes;
 const names=new Set();
 for(const [key,refs] of Object.entries(rt.immutableReferences)){
  const name=nodes.find(x=>x.id===Number(key)).name;names.add(name);
  const n=BigInt(params[name]).toString(16).padStart(64,'0');assert.equal(n.length,64);
  for(const {start,length} of refs){assert.equal(length,32);buf.write(n,start,32,'hex')}
 }
 assert.deepEqual([...names].sort(),Object.keys(params).sort());
 return '0x'+buf.toString('hex');
}
export function expectedDeployment(nonce){
 assert(Number.isSafeInteger(nonce)&&nonce>=0);
 const g=getCreateAddress({from:roles.nct,nonce});
 const a=getCreateAddress({from:g,nonce:1}),t=getCreateAddress({from:g,nonce:2});
 const adapterCode=runtime(adapter,'Backing.sol','Backing',{gate:g,asset:t});
 const adapterHash=keccak256(adapterCode);
 const tokenCode=runtime(token,'Lifecycle.sol','Lifecycle',{issuer:g,verifier:a,schedule,tradeEnd:times[1],cancelEnd:times[2],bookEnd:times[3],deliveryEnd:times[4]});
 const tokenCodeHash=keccak256(tokenCode);
 const bound=bind(g,tokenCodeHash);
 const gateCode=runtime(gate,'Handoff.sol','Handoff',{verifierProof:a,adapterHash,token:bound.t,request:bound.request,intent:bound.intent,tokenCodeHash});
 return {...bound,adapterCode,adapterHash,gateCode,tokenCode,tokenCodeHash,gateCodeHash:keccak256(gateCode)};
}
export function expectedState(d,stage){
 assert(['created','backed','approved','issued'].includes(stage));
 const prepared=stage!=='created',issued=stage==='issued';
 const rows=[['issuer',[],d.g],['verifier',[],d.a],['schedule',[],schedule],['tradeEnd',[],times[1]],
  ['cancelEnd',[],times[2]],['bookEnd',[],times[3]],['deliveryEnd',[],times[4]],['validUntil',[],prepared?times[3]:0],
  ['proof',[],prepared?proof:'0x'+'00'.repeat(32)],['liveLimit',[],prepared?75:0],['paused',[],false],
  ['cumulative',[],issued?20:0],['escrow',[],prepared?30000:0],['burned',[],0],['nextLot',[],0],['nextBooking',[],0],
  ['BASE',[],101],['REWARD',[],102],['used',[d.request],issued]];
 batch.holders.forEach((key,i)=>{
  const h=roles[key],got=issued&&i===0;
  rows.push(['eligible',[h],true],['award',[h],[...batch.awards[i],got]],['cash',[h],i===3?10000:0]);
  batch.ids.forEach((k,j)=>rows.push(['balanceOf',[h,k],got?batch.awards[i][j]:0],['locked',[h,k],0]));
  for(const fn of ['capacity','bonds','reserved','delivered','paid','pendingRelease'])
    rows.push([fn,[i],prepared&&fn==='capacity'?25:prepared&&fn==='bonds'?5000:0]);
 });
 assert.equal(rows.length,71);
 return rows.map(([fn,args,out])=>({fn,args,data:lifecycle.encodeFunctionData(fn,args),
    expected:lifecycle.encodeFunctionResult(fn,Array.isArray(out)?out:[out])}));
}
