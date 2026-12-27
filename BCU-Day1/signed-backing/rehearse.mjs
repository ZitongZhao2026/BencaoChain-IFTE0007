// Offline only. No signing. The EIP-712 standard's published Ether Mail example
// tests signature handling. It is explicitly rejected by the production constructor.
// Only the local fixture checks the Mail vector, alongside the independently computed BCU digest.
import fs from 'node:fs';
import solc from 'solc';
import {TypedDataEncoder,verifyTypedData,AbiCoder,concat} from 'ethers';
import {config,backingInterface,sha} from './prepare.mjs';
import {marker,statement,validateSigned} from './statement.mjs';
import {observation} from './observe.mjs';
import assert from 'node:assert/strict';
import {VM} from '@ethereumjs/vm';
import {Common,Hardfork} from '@ethereumjs/common';
import {Block} from '@ethereumjs/block';
import {Account,Address,hexToBytes,bytesToHex} from '@ethereumjs/util';
import {toBeHex,zeroPadValue,getAddress,ZeroHash,id,keccak256} from 'ethers';
import {expectedDeployment,roles,fixed,handoff,lifecycle,creation,batch,seconds} from './prepare.mjs';
import {checkState,checkLogs,plan,stages,steps,beforeWallet} from './policy.mjs';
const common=Common.custom({chainId:11155111,networkId:31337},{hardfork:Hardfork.Shanghai});
const vm=await VM.create({common});
const sm=vm.stateManager,addr=Address.fromString,hex=bytesToHex;
const nonce=14,vnonce=3,d=expectedDeployment(nonce);
for(const [a,n] of [[roles.nct,nonce],[roles.verifier,vnonce]])await sm.putAccount(addr(a),Account.fromAccountData({nonce:BigInt(n),balance:0n}));
await sm.putContractCode(addr(roles.verifier),hexToBytes(marker));
// Record only slots actually written by the isolated VM. Re-read them from the post-state.
const keys=new Map(),original=sm.putContractStorage.bind(sm);
sm.putContractStorage=async (address,key,value)=>{
 const a=getAddress(address.toString());if(!keys.has(a))keys.set(a,new Set());keys.get(a).add(hex(key));
 return original(address,key,value);
};
const overrides={};
const base=seconds(batch.asOf)+3600;
let height=10;
const mockHash=i=>id('LOCAL-MODEL-ONLY/'+i);
vm.evm.blockchain.getBlock=async n=>({hash:()=>hexToBytes(mockHash(n))});
let block;
function at(time,n=height+1){
 height=n;block=Block.fromBlockData({header:{timestamp:BigInt(time),number:BigInt(n),gasLimit:60000000n,baseFeePerGas:100000000n}},{common});
 return {number:n,time,hash:mockHash(n)};
}
const log=[],issues=[],checks=[],states=[],full=[];
const time=()=>Number(block.header.timestamp);
async function message(from,to,data,{gas=50000000,probe=false,price=1000000000n}={}){
 const caller=addr(from);
 await vm.evm.journal.cleanup();sm.originalStorageCache.clear();
 if(probe)await sm.checkpoint();
 try{
 const res=await vm.evm.runCall({caller,origin:caller,...(to?{to:addr(to)}:{}),data:hexToBytes(data),block,gasPrice:price,gasLimit:BigInt(gas)});
 const x=res.execResult;let reason;
 if(x.exceptionError){
 const raw=hex(x.returnValue);reason=raw.startsWith('0x08c379a0')?handoff.parseError(raw).args[0]:x.exceptionError.error;
 }
 const logs=(x.logs??[]).map(([a,t,b])=>({address:hex(a),topics:t.map(z=>hex(z)),data:hex(b)}));
 return {gas:Number(x.executionGasUsed),reason,output:hex(x.returnValue),logs,address:res.createdAddress?.toString()};
 }finally{if(probe)await sm.revert()}
}
const sender=roles.nct,a=roles.alice,b=roles.bob,v=roles.verifier;
async function reject(name,from,to,data,want,opts={}){
 const x=await message(from,to,data,{probe:true,...opts});assert.equal(x.reason,want,name+' '+x.reason);
 assert.equal(x.logs.length,0);checks.push({name,expected:want,observed:x.reason});
}
async function read(name,args=[]){
 const r=await message(sender,d.t,lifecycle.encodeFunctionData(name,args),{probe:true});
 assert(!r.reason,r.reason);return Number(lifecycle.decodeFunctionResult(name,r.output)[0])
}
let approval;
async function snapshot(stage){
 const fields=checkState(d,stage,approval);
 const readings=[];
 for(const r of fields){
  const z=await message(sender,r.to,r.data,{probe:true});assert.equal(z.output,r.expected,stage+' '+r.fn);readings.push([r.to,r.fn,z.output])
 }
 states.push({stage,readings});
 const view=observation(d,stage,approval);
 const observed=await message(sender,null,view.input.data,{probe:true});
 assert.equal(keccak256(observed.output),view.hash,stage+' reader');
 if(stage!=='issued'){
  const layer={};for(const ad of [d.g,d.a,d.t]){
   const state={};
   for(const k of keys.get(ad)??[]){const raw=hex(await sm.getContractStorage(addr(ad),hexToBytes(k)));state[k]=zeroPadValue(raw,32)}
   layer[ad]={state,code:hex(await sm.getContractCode(addr(ad)))};
  }
  overrides[stage]=layer;
 }
}
async function act(p){
 assert.equal((await sm.getAccount(addr(p.from))).nonce,BigInt(p.nonce));
 const z=await message(p.from,p.to,p.data,{gas:p.gasLimit});assert(!z.reason,p.step+' '+z.reason);
 const events=checkLogs(p.step,d,z.logs,p,time(),approval);
 const intrinsic=21000+(p.to?0:32000+2*Math.ceil((p.data.length-2)/64))+Array.from(hexToBytes(p.data)).reduce((n,x)=>n+(x?16:4),0);
 assert(z.gas+intrinsic<p.gasLimit,p.step+' exceeds ceiling');
 log.push({step:p.step,modelBlock:height,modelTime:time(),modelNonce:p.nonce,executionGas:z.gas,shanghaiGasBeforeRefund:z.gas+intrinsic,events,logs:z.logs,calldataHash:keccak256(p.data)});
 return z;
}
const genesis=at(base);
const until=base+3600;
const data=statement(until);
const sample=JSON.parse(fs.readFileSync(new URL('offline/eip712-example.json',import.meta.url)));
const {domain,types,message:mail}=sample.message;delete types.EIP712Domain;
const digest=TypedDataEncoder.hash(domain,types,mail);
assert.equal(digest,'0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2');
assert.equal(verifyTypedData(domain,types,mail,sample.signature),sample.signer);
assert.throws(()=>validateSigned({...data,signature:sample.signature}));
const args=sig=>AbiCoder.defaultAbiCoder().encode(['uint256','bytes'],[until,sig]);
await reject('production rejects absent proof',sender,null,concat([creation,args('0x')]),'missing or unsupported signature');
await reject('production rejects unrelated Mail proof',sender,null,concat([creation,args(sample.signature)]),'wrong key');
const alt=structuredClone(config);
const src=alt.sources['Handoff.sol'];
src.content=src.content.replace('ECDSA.recover(h,sig)==VERIFIER','h=='+data.digest+' && ECDSA.recover('+digest+',sig)=='+sample.signer);
const test=JSON.parse(solc.compile(JSON.stringify(alt),{import:n=>{
 assert(n.startsWith('@openzeppelin/contracts/')&&!n.includes('..'));
 return {contents:fs.readFileSync(new URL('../node_modules/'+n,import.meta.url),'utf8')};
}}));
assert(!test.errors?.some(e=>e.severity==='error'),test.errors?.[0]?.formattedMessage);
const init='0x'+test.contracts['Handoff.sol'].Handoff.evm.bytecode.object;
assert.notEqual(init,creation);
const deploy={from:sender,step:'deploy',nonce,gasLimit:50000000,data:concat([init,args(sample.signature)])};
const created=await act(deploy);assert.equal(getAddress(created.address),d.g);
// Only test-constructor source metadata differs at runtime. Restore the production metadata before approval.
const beforeCode=hex(await sm.getContractCode(addr(d.g)));
const fixtureHash=keccak256(hex(await sm.getContractCode(addr(d.a))));
assert.equal(fixtureHash,d.adapterHash);
assert.equal(hex(await sm.getContractCode(addr(d.t))),d.tokenCode);
assert.equal(beforeCode.slice(0,-106),d.gateCode.slice(0,-106));
await sm.putContractCode(addr(d.g),hexToBytes(d.gateCode));await sm.putContractCode(addr(d.a),hexToBytes(d.adapterCode));
// The fixture constructor additionally required h == data.digest.
await snapshot('backed');
await reject('direct verifier cannot register',v,d.a,backingInterface.encodeFunctionData('register'),'registration scope');
await reject('direct issuer bypass',sender,d.t,d.inner,'issuer');
const anchor=at(base+60);
const ap=plan('approve',d,nonce+1,1500000,anchor);
const placeholder={number:height-1,time:base+48,hash:mockHash(height-1),evidence:id('simulation-only')};
const badExec=plan('execute',d,nonce+2,1500000,anchor,placeholder);
await reject('skip approval',sender,d.g,badExec.data,'no earlier live approval');
const changed=(p,name,i,value)=>{const args=[...handoff.decodeFunctionData(name,p.data)];args[i]=value;return handoff.encodeFunctionData(name,args)};
const active=at(base+420,height+30);
await reject('wrong approving role',v,d.g,ap.data,'NCT on Sepolia only');
await reject('substituted intent',sender,d.g,changed(ap,'approveAlice',0,id('different quantity')),'wrong intent or missing review');
await reject('unbound evidence',sender,d.g,changed(ap,'approveAlice',1,id('different evidence')),'review binding');
await reject('price breach',sender,d.g,ap.data,'effective fee',{price:3000000000n});
async function roleGuard(p) {
 for(const [name,account,code,want] of [['delegated NCT',sender,marker,'NCT on Sepolia only'],['changed verifier',v,'0x','role code']]){
  await sm.checkpoint();
  try{await sm.putContractCode(addr(account),hexToBytes(code));await reject(p.step+' '+name,sender,d.g,p.data,want)}
  finally{await sm.revert()}
 }
}
await roleGuard(ap);
await act(ap);approval={...active,evidence:ap.evidence};await snapshot('approved');
const next=at(base+444,height+2);
const ex=plan('execute',d,nonce+2,1500000,next,approval);
const mock={chainId:11155111,accounts:[sender],latest:ex.nonce,pending:ex.nonce,balance:ex.maximumWei,
 checkedAt:time()*1000,now:time()*1000+5000,providers:['publicnode','nodies','tenderly'],reviewHash:id('local-model'),
 decision:'PERSONALLY_APPROVE_EXACT_CALL',approvedDigest:ex.unsignedHash,boundReview:id('local-model'),alreadyHandedOff:false};
assert.equal(beforeWallet(ex,ex,mock),'ONE_EXACT_WALLET_PREVIEW');
for(const [name,props] of Object.entries({'missing decision':{decision:null},'repeated request':{alreadyHandedOff:true},'changed pending nonce':{pending:ex.nonce+1},'stale precheck':{now:mock.now+31000}})){
 assert.throws(()=>beforeWallet(ex,ex,{...mock,...props}));checks.push({name,expected:'stop',observed:'stop'});
}
assert.throws(()=>beforeWallet({...ex,value:1},ex,mock));
at(base+456);
await reject('incorrect prior block',sender,d.g,changed(ex,'executeAlice',1,id('wrong block')),'wrong approval or stale evidence');
await reject('repeat approval',sender,d.g,ap.data,'closed');
await sm.checkpoint();
assert(!(await message(sender,d.g,handoff.encodeFunctionData('revoke'))).reason);
await reject('revocation',sender,d.g,ex.data,'no earlier live approval');
await sm.revert();
const n=height;at(next.time+900,n+74);
await reject('expired review',sender,d.g,ex.data,'invalid review time');
at(active.time+1800,n+148);await reject('expired approval',sender,d.g,ex.data,'no earlier live approval');
at(active.time+720,n+57);
await roleGuard(ex);await act(ex);await snapshot('issued');
await reject('replay after use',sender,d.g,ex.data,'no earlier live approval');

assert.equal(await read('cumulative'),20);assert.equal(await read('balanceOf',[a,101]),12);assert.equal(await read('balanceOf',[a,102]),8);
const summary={mode:'ISOLATED_UNSIGNED_REHEARSAL',network:false,wallet:false,newSignatures:0,transactions:0,
 source:sample.source,fixture:'Published Ether Mail signature accepted ONLY by a local test build. Production deployment rejected it. No BCU verifier signature exists. Production approval and execution ran from the modeled backing state.',
 productionInitHash:keccak256(creation),fixtureInitHash:keccak256(init),typedHashMatches:data.digest,
 steps:log,checks,states,after:{aliceBase:12,aliceReward:8,cumulative:20,available:55}};
console.log(JSON.stringify(process.argv[2]==='--fixture'?{mode:'VM_OVERRIDES_ONLY',nonce,overrides}:summary,null,2));
