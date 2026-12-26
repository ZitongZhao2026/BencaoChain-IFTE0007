// Offline reproduction of an incomplete fixed block lookup. Never fills missing data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const hash=path=>createHash('sha256').update(raw(path)).digest('hex');
for(const line of raw('segmented-review.sha256').trim().split('\n')){
 const [h,path]=line.split('  ');assert.equal(hash(path),h);
}
const file='segmented-review/archive.json';
assert.equal(hash(file),'64d2860a4abe8233435cb7eaea21bb959d2f74e5c7de8dae9b754e6b6d3f6c59');
const e=JSON.parse(raw(file)),p=JSON.parse(raw('segmented-review/proposal.json'));
assert.equal(e.unsignedHash,p.unsignedHash);assert.equal(e.authorization,false);
assert.equal(e.stopped,'review expired or stopped');assert.equal(e.rounds.length,0);assert(!e.observed&&!e.intervals);
const hosts=['publicnode','nodies','tenderly'];assert.deepEqual(Object.keys(e.logs),hosts);
let head,anchor;const results={};
for(const name of hosts){
 const rows=e.logs[name];
 const calls=rows.flatMap(row=>{
  assert.equal(row.status,200);assert(row.start>=e.startsAt&&row.end<=e.finishedMs);
  return row.request.map(req=>{
   const matches=[row.reply].flat().filter(v=>v.id===req.id);assert.equal(matches.length,1);
   const [response]=matches;assert(response.jsonrpc==='2.0'&&!response.error);
   return {...req,result:response.result};
  });
 });
 assert.deepEqual(calls.map(c=>c.method),['eth_chainId','eth_getBlockByNumber','eth_getBlockByNumber','eth_gasPrice',...(name==='publicnode'?['eth_estimateGas']:[])]);
 assert.equal(calls[0].result,'0xaa36a7');assert.deepEqual(calls[1].params,['latest',false]);
 const {number,hash:h,parentHash,timestamp}=calls[1].result;
 const seen={number:Number(number),hash:h,parentHash,time:Number(timestamp)};
 head??=seen;assert.deepEqual(seen,head);
 assert.deepEqual(calls[2].params,['0x'+(head.number-1).toString(16),false]);
 const b=calls[2].result;
 if(name==='nodies'){
  assert.equal(b,null);assert.equal(rows[1].failure,'eth_getBlockByNumber failed');
 }else{
  assert.equal(b.hash,head.parentHash);assert.equal(Number(b.number),head.number-1);
  assert(Number(b.timestamp)<head.time);anchor??=b.hash;assert.equal(b.hash,anchor);
 }
 results[name]={calls:calls.length,blockHash:b?.hash??null};
}
console.log(JSON.stringify({scope:'HISTORICAL_STOP_ONLY',startedUTC:new Date(e.startsAt).toISOString(),
 elapsedMs:e.finishedMs-e.startsAt,head,requestedBlock:head.number-1,results,
 failure:'Nodies returned null for the fixed block',originalStop:e.stopped,
 stateChecks:0,simulations:0,eventQueries:0,release:false},null,2));
