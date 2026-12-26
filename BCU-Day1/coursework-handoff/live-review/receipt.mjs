// Read-only verification of the independent creation, never a wallet interface.
// Requires a separately observed transaction ID plus the locally recorded wallet response.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {AbiCoder,concat,Transaction,ZeroHash,toQuantity as hex,getAddress,dataLength,dataSlice,keccak256} from 'ethers';
import solc from 'solc';
import {roles,expectedDeployment,expectedState,creation,fixed,handoff,sha} from '../prepare.mjs';
import {providers,checkState} from '../audit.mjs';
import {config} from './deploy.mjs';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8'),json=f=>JSON.parse(read(f));
const {p}=config,d=expectedDeployment(p.nonce);
const source=read('../../sepolia-v3/phase7-alice-review-v3-5/ReadViews.sol');
assert.equal(sha(source),'901a4f88d4a10c7dfd87c2a45ddce386b43dd82342d04bf8a7f1f0bebdc26c69');
assert(solc.version().startsWith('0.8.30+commit.73712a01.'));
const build=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{'ReadViews.sol':{content:source}},
 settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'*':['evm.bytecode.object']}}}})));
assert(!build.errors?.some(x=>x.severity==='error'));
const init='0x'+build.contracts['ReadViews.sol'].ReadViews.evm.bytecode.object;
const abi=AbiCoder.defaultAbiCoder(),rows=expectedState(d,'created');
const groups=[rows.slice(0,19),...Array.from({length:4},(_,i)=>rows.slice(19+i*13,32+i*13))];
assert.deepEqual(groups.map(g=>g.length),[19,13,13,13,13]);
const gateFields={token:d.t,request:d.request,intent:d.intent,tokenCodeHash:d.tokenCodeHash,NCT:roles.nct,VERIFIER:roles.verifier,
 ALICE:roles.alice,phase:0,approvalBlock:0,approvedAt:0,expires:0,approvalEvidence:ZeroHash};
const gateChecks=Object.entries(gateFields).map(([name,value])=>[handoff.encodeFunctionData(name,[]),handoff.encodeFunctionResult(name,[value])]);
const hosts={publicnode:'ethereum-sepolia-rpc.publicnode.com',nodies:'ethereum-sepolia-public.nodies.app',tenderly:'sepolia.gateway.tenderly.co'};
const methods=new Set(['eth_chainId','eth_getTransactionByHash','eth_getTransactionReceipt','eth_getBlockByNumber','eth_getCode','eth_getTransactionCount','eth_call']);
const quantity=x=>{const n=BigInt(x);assert(hex(n)===x);return n};
const equalAddr=(a,b)=>assert.equal(getAddress(a),getAddress(b));
async function run(pin){
 assert(/^0x[0-9a-f]{64}$/.test(pin)&&pin!==ZeroHash);
 const request=json('matched-session/01-review-request.json'),result=json('matched-session/02-read-result.json'),
 presentation=json('matched-session/03-presentation-check.json'),outcome=json('matched-session/04-wallet-result.json');
 assert.equal(request.sourceDigest,sha(read('workstation.sha256')));assert.deepEqual(request.proposal,p);
 assert.equal(outcome.status,'HASH');assert.equal(outcome.hash,pin);
 assert.equal(result.sha256,sha(read('matched-reads/archive.json')));assert.equal(result.sha256,presentation.seal);
 assert.deepEqual(result.review,json('matched-reads/archive.json').observed);
 const rev=result.review;
 assert(rev.creationHash===p.creationHash&&rev.head.hash===presentation.head&&presentation.creationHash===p.creationHash);
 assert(presentation.timeMs>=rev.checkedMs&&presentation.timeMs<rev.expiresMs&&outcome.timeMs>=presentation.timeMs);
 const dest=new URL('receipt-'+pin.slice(2)+'/',import.meta.url);fs.mkdirSync(dest,{mode:0o700});
 const archive={scope:'DEPLOYMENT_RECEIPT_ONLY',pin,providers:hosts,logs:{},records:{},startMs:Date.now()};
 async function one(name){
  const log=archive.logs[name]=[];
  async function get(method,...params){
   assert(methods.has(method));if(log.length)await sleep(name==='tenderly'?(log.at(-1).request.method==='eth_call'?1000:220):100);
   const request={id:log.length+1,jsonrpc:'2.0',method,params},entry={request,startMs:Date.now()};log.push(entry);
   const r=await fetch('https://'+hosts[name]+'/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request),redirect:'error',signal:AbortSignal.timeout(10000)});
   entry.http=r.status;const raw=await r.text();entry.endMs=Date.now();assert(raw.length<2000000);
   const v=entry.reply=JSON.parse(raw);assert(r.ok&&v.id===request.id&&v.jsonrpc==='2.0'&&!('error' in v)&&v.result!=null,method+' unavailable');return v.result;
  }
  assert.equal(await get('eth_chainId'),'0xaa36a7');
  const tx=await get('eth_getTransactionByHash',pin),r=await get('eth_getTransactionReceipt',pin);
  assert.equal(tx.hash,pin);assert.equal(r.transactionHash,pin);assert(tx.to===null&&r.to===null);
  assert.equal(tx.input,creation);assert.equal(keccak256(tx.input),p.creationHash);assert.deepEqual(tx.accessList,[]);
  const signed=Transaction.from({type:Number(quantity(tx.type)),chainId:tx.chainId,nonce:Number(quantity(tx.nonce)),gasLimit:tx.gas,
   maxFeePerGas:tx.maxFeePerGas,maxPriorityFeePerGas:tx.maxPriorityFeePerGas,to:null,value:tx.value,accessList:tx.accessList,
   data:tx.input,signature:{r:tx.r,s:tx.s,yParity:Number(quantity(tx.yParity??tx.v))}});
  assert.equal(signed.unsignedHash,request.request.unsignedHash);assert.equal(signed.unsignedHash,presentation.unsignedHash);assert.equal(signed.hash,pin);for(const a of [tx.from,r.from,signed.from])equalAddr(a,roles.nct);
  assert(signed.chainId===11155111n&&signed.type===2&&signed.nonce===9&&signed.value===0n);
  assert.equal(r.status,'0x1');equalAddr(r.contractAddress,d.g);assert.deepEqual(r.logs,[]);
  const num=quantity(r.blockNumber),tag=hex(num),prior=hex(num-1n);
  assert(num>BigInt(rev.head.number)&&tx.blockNumber===tag);
  const block=t=>get('eth_getBlockByNumber',t,false);
  const h=await block(tag),parent=await block(prior),confirmed=await block(hex(num+1n));
  assert(h.number===tag&&parent.number===prior&&confirmed.number===hex(num+1n)&&h.hash===r.blockHash&&h.hash===tx.blockHash);
  assert(h.parentHash===parent.hash&&confirmed.parentHash===h.hash&&quantity(parent.timestamp)<quantity(h.timestamp)&&quantity(h.timestamp)<quantity(confirmed.timestamp));
  assert(tx.transactionIndex===r.transactionIndex&&h.transactions[Number(quantity(r.transactionIndex))]===pin);
  assert(quantity(h.timestamp)<BigInt(fixed.deadline)&&quantity(h.timestamp)>BigInt(rev.head.timestamp));
  const price=quantity(r.effectiveGasPrice),used=quantity(r.gasUsed);
  assert(used>0n&&used<=signed.gasLimit&&price<=signed.maxFeePerGas&&price<=quantity(h.baseFeePerGas)+signed.maxPriorityFeePerGas);
  const cost=price*used;
  const budgetMatch=signed.gasLimit===BigInt(p.proposedGasLimit)&&signed.maxFeePerGas===BigInt(p.proposedMaxFeePerGasWei)&&
   signed.maxPriorityFeePerGas===BigInt(p.proposedPriorityFeeCapWei)&&cost<=BigInt(rev.maxCostWei);
  const before={gateCode:await get('eth_getCode',d.g,prior),tokenCode:await get('eth_getCode',d.t,prior)};
  assert.deepEqual(before,{gateCode:'0x',tokenCode:'0x'});
  assert.equal(await get('eth_getTransactionCount',roles.nct,prior),'0x9');
  const after={gateCode:await get('eth_getCode',d.g,tag),tokenCode:await get('eth_getCode',d.t,tag),readings:[]};
  assert(after.gateCode===d.gateCode&&after.tokenCode===d.tokenCode);
  for(const group of groups){
   const data=concat([init,abi.encode(['address','bytes[]'],[d.t,group.map(g=>g.data)])]);
   const got=await get('eth_call',{data,gas:hex(4000000),value:'0x0'},tag);
   let offset=0;for(const row of group){const end=offset+dataLength(row.expected);after.readings.push([row.data,dataSlice(got,offset,end)]);offset=end}
   assert.equal(offset,dataLength(got));
  }
  checkState(d,'created',after);
  for(const [data,expected] of gateChecks)assert.equal(await get('eth_call',{to:d.g,data},tag),expected);
  assert.equal((await block(tag)).hash,h.hash);assert.equal((await block(confirmed.number)).hash,confirmed.hash);
  archive.records[name]={tx,receipt:r,header:h,parent,confirmed,before,after};
  return {pin,block:h.hash,number:Number(num),parent:parent.hash,confirmed:confirmed.hash,operator:signed.from,gate:d.g,token:d.t,
   paidWei:cost.toString(),budgetMatch,returnedInWindow:outcome.receivedBeforeDeadline===true&&outcome.timeMs<rev.expiresMs,tokenChecks:71,gateChecks:gateChecks.length};
 }
 try{
  const results=await Promise.allSettled(providers.map(one));
  for(const result of results)if(result.status==='rejected')throw result.reason;
  for(const r of results)assert.deepEqual(r.value,results[0].value);
  archive.observed=results[0].value;
  assert(archive.observed.budgetMatch&&archive.observed.returnedInWindow,'Review fee or wallet timing before proceeding');
  archive.status='CREATION_VERIFIED_ONLY';console.log(archive.observed);
 }catch(e){archive.stopped=String(e.message).slice(0,250);process.exitCode=2;console.error(archive.stopped)}
 finally{archive.endMs=Date.now();fs.writeFileSync(new URL('archive.json',dest),JSON.stringify(archive,null,2)+'\n',{flag:'wx',mode:0o600})}
}
if(process.argv.length===4&&process.argv[2]==='--verify-observed-deployment')await run(process.argv[3]);
else {assert.equal(process.argv.length,2);console.log('Offline only. Prepared',rows.length,'token and',gateChecks.length,'gate checks. No transaction or RPC.')}
