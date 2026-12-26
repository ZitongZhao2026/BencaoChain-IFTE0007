import {history} from './ranges.mjs';
// Evidence already received, offline only. Missing responses remain missing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {toQuantity as hex} from 'ethers';
import {sha,roles,fixed} from '../prepare.mjs';
import {call,cap,gas,views,proposal,d} from './assess.mjs';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
for(const dir of ['initial-review','estimated-review','independent-review','segmented-review']){
 for(const line of read(dir+'.sha256').trim().split('\n')){
  const [hash,name]=line.split('  ');assert.equal(sha(read(name)),hash);
 }
}
assert.deepEqual(proposal,JSON.parse(read('estimated-review/proposal.json')));
assert.deepEqual(proposal,JSON.parse(read('proposal.json')));
assert(BigInt(fixed.maxFeePerGas)===2000000000n&&cap===1500000000n);
const e=JSON.parse(read('hash-review/archive.json'));
assert(!e.stopped&&e.observed.status==='SNAPSHOT_ONLY_NO_RELEASE'&&e.observed.authorization===false&&e.authorization===false);
assert.equal(e.unsignedHash,proposal.unsignedHash);
const obs={};let common;
const heads=['publicnode','nodies','tenderly'].map(name=>e.logs[name][0].reply.find(r=>r.id===2).result);
const high=heads.reduce((x,y)=>Number(x.number)>=Number(y.number)?x:y);
assert.equal(Number(high.number),e.parent.number+1);assert.equal(high.parentHash,e.parent.hash);
assert(heads.every(h=>h.hash===high.hash||h.hash===high.parentHash));
for(const host of ['publicnode','nodies','tenderly']){
 const flat=e.logs[host].flatMap(row=>{
  assert.equal(row.status,200);
  const list=[row.reply].flat();
  return row.request.map(r=>{
   const v=list.filter(y=>y.id===r.id);
   assert(v.length===1&&v[0].jsonrpc==='2.0'&&v[0].result!=null&&!v[0].error);
   return {...r,value:v[0].result};
  });
 });
 let i=0;
 function take(method,...params){
  const r=flat[i++];assert.equal(r.method,method);assert.deepEqual(r.params,params);assert.equal(r.id,i);return r.value;
 }
 assert.equal(take('eth_chainId'),'0xaa36a7');
 const top=take('eth_getBlockByNumber','latest',false);
 const tag=hex(e.parent.number),h=take('eth_getBlockByHash',e.parent.hash,false);
 assert.equal(h.hash,e.parent.hash);assert.equal(Number(h.timestamp),e.parent.timestamp);
 assert.equal(Number(h.number),e.parent.number);
 assert(h.number===tag&&Number(h.number)>proposal.referenceBefore.block);
 assert((h.hash===top.parentHash&&Number(top.number)===Number(tag)+1&&Number(h.timestamp)<Number(top.timestamp))||
   (h.hash===top.hash&&top.number===tag));
 const q=BigInt(take('eth_gasPrice'));assert(q>0n&&q<=cap);
 const estimate=Number(take('eth_estimateGas',{from:roles.verifier,to:d.t,nonce:'0x1',data:call.data,value:'0x0'},tag));
 assert(estimate>0&&Math.ceil(estimate*1.2)<=gas);
 let vb;
 for(const t of [tag,'latest','pending']){
  assert.equal(take('eth_getTransactionCount',roles.nct,t),hex(10));assert.equal(take('eth_getTransactionCount',roles.verifier,t),hex(1));
  assert(BigInt(take('eth_getBalance',roles.nct,t))>0n);
  const b=BigInt(take('eth_getBalance',roles.verifier,t));assert(b>=BigInt(gas)*cap);
  vb??=b;assert.equal(vb,b);
  for(const [a,code] of [[roles.nct,'0x'],[roles.verifier,'0x'],[d.g,d.gateCode],[d.t,d.tokenCode],[roles.alice,'0x']])assert.equal(take('eth_getCode',a,t),code);
  assert.equal(take('eth_getTransactionCount',d.g,t),'0x2');assert.equal(take('eth_getTransactionCount',d.t,t),'0x1');
  assert.equal(take('eth_call',call,t),'0x');
 }
 const snapshot={block:Number(tag),hash:h.hash,estimate,minimumWithMargin:Math.ceil(estimate*1.2),verifierWei:String(vb)};
 common??=snapshot;assert.deepEqual(common,snapshot);
 let readings=0;
 for(const [j,v] of views.entries()){
  assert(i<flat.length);
  assert.equal(take('eth_call',v.input,tag),v.expected);readings+=[19,13,13,13,13,19][j];
 }
 const intervals=history(proposal.referenceBefore.block,Number(tag),[d.g,d.t]);
 assert.deepEqual(e.intervals,intervals);
 for(const range of intervals)assert.deepEqual(take('eth_getLogs',range),[]);
 const closing=take('eth_getBlockByNumber',tag,false);
 assert.equal(h.hash,closing.hash);assert.equal(closing.number,tag);
 assert.equal(take('eth_getTransactionCount',roles.verifier,'pending'),'0x1');
 assert.equal(i,flat.length);assert.equal(readings,90);
 assert.equal(e.observed.at.hash,h.hash);assert.equal(e.observed.estimate,estimate);
 assert.equal(e.observed.verifierBalanceWei,String(vb));
 obs[host]={responses:i,attestSimulations:3,matchedReadings:readings,intervals:intervals.length,events:0,closed:true};
}
console.log(JSON.stringify({status:'HISTORICAL_SNAPSHOT_ONLY',common,obs,from:proposal.referenceBefore.block,through:common.block,
    fixedContractPriceLimitWei:fixed.maxFeePerGas,proposedVerifierPriceLimitWei:cap.toString(),
    walletRelease:false,submitted:false},null,2));
