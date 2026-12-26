// Evidence already received, offline only. Missing responses remain missing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {toQuantity as hex} from 'ethers';
import {sha,roles,fixed} from '../prepare.mjs';
import {call,cap,gas,views,proposal,d} from './assess.mjs';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
for(const dir of ['initial-review','estimated-review','independent-review']){
 for(const line of read(dir+'.sha256').trim().split('\n')){
  const [hash,name]=line.split('  ');assert.equal(sha(read(name)),hash);
 }
}
assert.deepEqual(proposal,JSON.parse(read('estimated-review/proposal.json')));
assert.deepEqual(proposal,JSON.parse(read('proposal.json')));
assert(BigInt(fixed.maxFeePerGas)===2000000000n&&cap===1500000000n);
const e=JSON.parse(read('independent-review/archive.json'));
assert(e.stopped==='eth_getLogs failed'&&!e.observed);
assert.equal(e.unsignedHash,proposal.unsignedHash);
const obs={};let common;
for(const host of ['publicnode','nodies','tenderly']){
 const flat=e.logs[host].flatMap(row=>{
  assert.equal(row.status,200);
  const list=[row.reply].flat();
  return row.request.map(r=>{
   const v=list.filter(y=>y.id===r.id);
   if(host==='nodies'&&r.id===48){
    assert.equal(v[0].error.code,-32001);assert(v[0].error.message.includes('maximum allowed is 50 blocks'));return {...r,value:'RANGE_REFUSED'};
   }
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
 const tag=flat[2].params[0],h=take('eth_getBlockByNumber',tag,false);
 assert(h.number===tag&&Number(h.number)>proposal.referenceBefore.block);
 assert(h.hash===top.parentHash||h.hash===top.hash);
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
  if(i===flat.length)break;
  assert.equal(take('eth_call',v.input,tag),v.expected);readings+=[19,13,13,13,13,19][j];
 }
 let events=null,closed=false;
 if(i<flat.length)events=take('eth_getLogs',{fromBlock:hex(proposal.referenceBefore.block),toBlock:tag,address:[d.g,d.t]});
 if(host==='publicnode'){
  assert.deepEqual(events,[]);
  const closing=take('eth_getBlockByNumber',tag,false);
  assert.equal(h.hash,closing.hash);assert.equal(closing.number,tag);
  assert.equal(take('eth_getTransactionCount',roles.verifier,'pending'),'0x1');closed=true;
 }else if(host==='nodies')assert.equal(events,'RANGE_REFUSED');
 else assert.equal(events,null);
 assert.equal(i,flat.length);
 obs[host]={responses:i,attestSimulations:3,matchedReadings:readings,missingReadings:90-readings,events,closed};
}
console.log(JSON.stringify({status:'STOPPED_EVENT_RANGE',common,obs,
    fixedContractPriceLimitWei:fixed.maxFeePerGas,proposedVerifierPriceLimitWei:cap.toString(),
    walletRelease:false,submitted:false},null,2));
