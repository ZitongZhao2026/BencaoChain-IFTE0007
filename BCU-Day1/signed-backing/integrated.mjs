// Isolated EVM calls only. No provider, wallet or transaction submission.
// Archived block context and simulated callers test contract behaviour, not consensus.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import solc from 'solc';
import {SigningKey,computeAddress,randomBytes,TypedDataEncoder,AbiCoder,concat,keccak256,id} from 'ethers';
import {config,expectedDeployment,roles,fixed,handoff,lifecycle,backingInterface,creation,batch,seconds,expectedState} from './prepare.mjs';
import {marker,statement,validateSigned} from './statement.mjs';
import {VM} from '@ethereumjs/vm';
import {Common,Hardfork} from '@ethereumjs/common';
import {Block} from '@ethereumjs/block';
import {Account,Address,hexToBytes,bytesToHex} from '@ethereumjs/util';
const read=n=>JSON.parse(fs.readFileSync(new URL('../../Sepolia/15-signed-backing/'+n+'.json',import.meta.url)));
const [dep,ap,ex]=['deploy','approve','execute'].map(read),d=expectedDeployment(dep.record.nonce);
const [N,A,B]=[roles.nct,roles.alice,roles.bob],{g,t,a}=d;
const coder=AbiCoder.defaultAbiCoder(),types=['uint256','bytes'];
const init=dep.pin.proposal.data;
const [deadline,sig]=coder.decode(types,'0x'+init.slice(creation.length));
const proof=statement(Number(deadline));assert.equal(validateSigned({...proof,signature:sig}),init);
const common=Common.custom({chainId:11155111,networkId:31337},{hardfork:Hardfork.Shanghai});
const hashes=new Map([[ap.record.number,ap.record.hash],...[ap,ex].map(r=>[r.pin.proposal.ancestor,r.pin.proposal.anchor])]);
async function scenario(test){
 const vm=await VM.create({common}),sm=vm.stateManager,addr=Address.fromString;
 const trace=[],snapshots=[];
 vm.evm.blockchain.getBlock=async n=>{const h=hashes.get(Number(n));assert(h,'missing historical hash '+n);return {hash:()=>hexToBytes(h)}};
 let block,number,stamp;
 function at(s,n=number+1){stamp=s;number=n;block=Block.fromBlockData({header:{timestamp:BigInt(s),number:BigInt(n),gasLimit:60000000n,baseFeePerGas:100000000n}},{common})}
 let data=init,verifier=roles.verifier,key;
 if(test){
  // Random, process-local test identity. Never write its secret or a signature to disk.
  key=new SigningKey(randomBytes(32));verifier=computeAddress(key.publicKey);
  const c=structuredClone(config);
  for(const name of ['Terms.sol','Backing.sol']){
   const s=c.sources[name].content;assert.equal(s.split(roles.verifier).length,2);
   c.sources[name].content=s.replace(roles.verifier,verifier);
  }
  const out=JSON.parse(solc.compile(JSON.stringify(c),{import:n=>{assert(n.startsWith('@openzeppelin/')&&!n.includes('..'));return {contents:fs.readFileSync(new URL('../node_modules/'+n,import.meta.url),'utf8')}}}));
  assert(!out.errors?.some(x=>x.severity==='error'));
  data=concat(['0x'+out.contracts['Handoff.sol'].Handoff.evm.bytecode.object,coder.encode(types,[deadline,key.sign(proof.digest).serialized])]);
 }
 await sm.putAccount(addr(N),Account.fromAccountData({nonce:BigInt(dep.record.nonce)}));
 await sm.putAccount(addr(verifier),Account.fromAccountData({nonce:3n}));
 await sm.putContractCode(addr(verifier),hexToBytes(marker));
 async function call(from,to,bytes,probe=false){
  await vm.evm.journal.cleanup();sm.originalStorageCache.clear();
  if(probe)await sm.checkpoint();
  try{
   const sender=addr(from);
   const res=await vm.evm.runCall({caller:sender,origin:sender,...(to?{to:addr(to)}:{}),block,data:hexToBytes(bytes),gasPrice:1000000000n,gasLimit:50000000n});
   const x=res.execResult,raw=bytesToHex(x.returnValue);
   const reason=x.exceptionError?(raw.startsWith('0x08c379a0')?handoff.parseError(raw).args[0]:x.exceptionError.error):null;
   const events=(x.logs??[]).map(([ad,topics,b])=>(bytesToHex(ad).toLowerCase()===t.toLowerCase()?lifecycle:handoff).parseLog({topics:topics.map(k=>bytesToHex(k)),data:bytesToHex(b)}).name);
   return {raw,reason,events};
  }finally{if(probe)await sm.revert()}
 }
 async function step(name,from,to,bytes,expected=null){
  const r=await call(from,to,bytes,!!expected);assert.equal(r.reason,expected,name+': '+r.reason);
  if(expected)assert.equal(r.events.length,0);
  trace.push({name,epoch:stamp,expected:expected??'success',observed:r.reason??'success',events:r.events});
  return r;
 }
 async function get(fn,...args){
  const r=await call(N,t,lifecycle.encodeFunctionData(fn,args),true);assert.equal(r.reason,null);
  return Number(lifecycle.decodeFunctionResult(fn,r.raw)[0]);
 }
 async function snap(stage,expected){
  const v=[];for(const args of [['balanceOf',A,101],['balanceOf',A,102],['balanceOf',B,102],['cash',A],['cash',B],['cumulative'],['burned'],['escrow'],['paid',0],['reserved',0],['locked',B,102],['delivered',0]])v.push(await get(...args));
  assert.deepEqual(v,expected,stage);
  assert.equal(v[0]+v[1]+v[2],v[5]-v[6]);assert.equal(v[3]+v[4],10000);assert.equal(v[7]+v[8],30000);
  assert.equal(await get('liveLimit'),75);
  snapshots.push({stage,values:v});
 }
 for(const x of [dep,ap,ex]){
  at(x.record.time,x.record.number);
  if(x===ap)await step('no prior approval',N,g,ex.pin.proposal.data,'no earlier live approval');
  const r=await step(x.record.step,N,x===dep?null:g,x===dep?data:x.pin.proposal.data);
  assert.deepEqual(r.events,x.record.events);
  if(x===dep)for(const [ad,code] of [[t,d.tokenCode],[g,d.gateCode],[a,d.adapterCode]]){
   if(!test||ad===t)assert.equal(bytesToHex(await sm.getContractCode(addr(ad))),code);
  }
  for(const row of expectedState(d,x===ex?'issued':'backed'))assert.equal((await call(N,t,row.data,true)).raw,row.expected,row.fn);
 }
 await step('used approval',N,g,ex.pin.proposal.data,'no earlier live approval');
 await snap('issue',[12,8,0,0,10000,20,0,30000,0,0,0,0]);
 const act=async(who,fn,...args)=>{at(stamp+12);return step(fn,who,t,lifecycle.encodeFunctionData(fn,args))};
 await act(A,'list',102,5,550);assert.equal(await get('locked',A,102),5);
 await act(B,'buy',1,2750);await snap('sale',[12,3,5,2750,7250,20,0,30000,0,0,0,0]);
 await act(B,'book',102,5,0);await snap('book',[12,3,5,2750,7250,20,0,30000,0,5,5,0]);
 await act(B,'cancel',1);await snap('cancel',[12,3,5,2750,7250,20,0,30000,0,0,0,0]);
 await act(B,'book',102,5,0);await snap('rebook',[12,3,5,2750,7250,20,0,30000,0,5,5,0]);
 if(test){
  const meter=id('ISOLATED CLASSROOM METER / 2'),until=seconds(batch.deliveryEnd);
  const m={token:t,batch:fixed.batchID,booking:2,centre:0,quantity:5,meter,submitBefore:until};
  const fields=Object.keys(m).map(name=>({name,type:name==='token'?'address':['meter','batch'].includes(name)?'bytes32':'uint256'}));
  const digest=TypedDataEncoder.hash(proof.payload.domain,{ConfirmDelivery:fields},m);
  const callData=backingInterface.encodeFunctionData('deliver',[2,0,5,meter,until,key.sign(digest).serialized]);
  at(seconds(batch.bookEnd)+17999);await step('17999 seconds',B,a,callData,'too early');
  at(stamp+1);await step('18000 seconds',B,a,callData);
  await snap('delivery',[12,3,0,2750,7250,20,5,28000,2000,0,0,5]);
  assert.equal(await get('metered',meter),1);assert.equal(await get('pendingRelease',0),1000);
  at(stamp+12);await step('repeat same delivery',B,a,callData,'inactive');
 }
 return {scope:test?'Test verifier only in Terms.sol and Backing.sol. Same Lifecycle runtime.':'Archived constructor and approval calls, exact three runtimes. Modelled callers. Local extension through rebooking.',trace,snapshots};
}
console.log(JSON.stringify({mode:'Offline Shanghai EVM, simulated sender and time. No broadcast or service.',request:d.request,tokenCodeHash:d.tokenCodeHash,columns:['Alice101','Alice102','Bob102','AlicePence','BobPence','issued','burned','escrowPence','creditPence','reservedA','lockedBob102','deliveredA'],original:await scenario(false),fixture:await scenario(true)},null,2));
