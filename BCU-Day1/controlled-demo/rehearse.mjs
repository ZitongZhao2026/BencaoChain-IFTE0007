// In-memory EVM messages, never transactions. No provider, wallet, signature or RPC.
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
const nonce=Number(process.argv[2]??44),vnonce=Number(process.argv[3]??6),d=expectedDeployment(nonce);
for(const [a,n] of [[roles.nct,nonce],[roles.verifier,vnonce]])await sm.putAccount(addr(a),Account.fromAccountData({nonce:BigInt(n),balance:0n}));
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
 if(stage!=='issued'){
  const layer={};for(const ad of [d.g,d.t]){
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
const deploy=plan('deploy',d,nonce,50000000);
const created=await act(deploy);
assert.equal(getAddress(created.address),d.g);
for(const [ad,expected] of [[d.g,d.gateCode],[d.t,d.tokenCode]])assert.equal(hex(await sm.getContractCode(addr(ad))),expected);
await snapshot('created');
const reg=plan('attest',d,vnonce,1800000);
at(base+24);
await reject('issuer cannot attest',sender,d.t,reg.data,'verifier');
await act(reg);await snapshot('backed');
await reject('second registration',v,d.t,reg.data,'attestation');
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
await act(ex);await snapshot('issued');
await reject('replay after use',sender,d.g,ex.data,'no earlier live approval');
const observe=async(label,expected)=>{
 const actual=await Promise.all([['balanceOf',a,101],['balanceOf',a,102],['balanceOf',b,102],['locked',a,102],['locked',b,102],
 ['cash',a],['cash',b],['cumulative'],['burned'],['escrow'],['paid',0],['reserved',0],['delivered',0],['pendingRelease',0]].map(([f,...args])=>read(f,args)));
 assert.deepEqual(actual,expected,label);full.push({label,expected,actual});
}
const initial=[12,8,0,0,0,0,10000,20,0,30000,0,0,0,0];
await observe('Alice',initial);
const call=async(from,name,args,event)=>{
 const res=await message(from,d.t,lifecycle.encodeFunctionData(name,args));assert(!res.reason,name+' '+res.reason);
 const logs=res.logs.map(x=>lifecycle.parseLog(x).name);assert(logs.includes(event),name);return logs;
};
at(base+1248);await call(a,'list',[102,5,550],'Listed');
await observe('Listed',[12,8,0,5,...initial.slice(4)]);
at(base+1260);await call(b,'buy',[1,2750],'Settled');
const traded=[12,3,5,0,0,2750,7250,20,0,30000,0,0,0,0];
await observe('Settled',traded);
const booked=traded.slice();booked[4]=5;booked[11]=5;
at(base+1272);await call(b,'book',[102,5,0],'Confirmed');await observe('Confirmed',booked);
at(base+1284);await call(b,'cancel',[1],'Cancelled');await observe('Cancelled',traded);
at(base+1296);await call(b,'book',[102,5,0],'Confirmed');await observe('Rebooked',booked);
const open=fixed.proofExpiry,delivery=[2,0,5,id('controlled synthetic meter')],payload=lifecycle.encodeFunctionData('deliver',delivery);
at(open-1,50000);await reject('delivery before opening',v,d.t,payload,'too early');
at(open+17999,51500);await reject('one second early',v,d.t,payload,'too early');
at(seconds(batch.deliveryEnd),64401);await reject('exclusive closing time',v,d.t,payload,'delivery closed');
at(open+18000,51501);await call(v,'deliver',delivery,'Fulfilled');
await observe('Delivered',[12,3,0,0,0,2750,7250,20,5,28000,2000,0,5,1000]);
assert.equal(await read('metered',[delivery[3]]),1);
assert.equal(await read('liveLimit'),75);
if(process.argv.includes('--fixture')) console.log(JSON.stringify({mode:'VM_OVERRIDES_ONLY',nonce,vnonce,overrides}));
else console.log(JSON.stringify({mode:'ISOLATED_EVM_MESSAGES_ONLY',signatures:0,broadcasts:0,realApproval:false,publicRPC:false,
 chainIdModel:11155111,syntheticBlockHashes:true,negativeProbesUseIndependentBranches:true,
 gate:d.g,token:d.t,codeHashes:[d.gateCodeHash,d.tokenCodeHash],intent:d.intent,request:d.request,approvalToExecutionSeconds:720,
 log,checks,states,columns:['Alice101','Alice102','buyer102','lockedAlice','lockedBuyer','cashAlice','cashBuyer','issued','burned','escrow','paidA','reservedA','deliveredA','pendingBondA'],units:'whole BCU and pence',full},null,2));
