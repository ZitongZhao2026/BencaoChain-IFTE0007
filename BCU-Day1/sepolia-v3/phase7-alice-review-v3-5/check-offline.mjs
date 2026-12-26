// Run as a standalone offline process. No session, wallet, keys, signing or live provider.
// The transport stub below only serves the synthetic continuity and final-check fixtures.
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {fileURLToPath} from 'node:url';
import https from 'node:https';
import {performance} from 'node:perf_hooks';
import {id,toQuantity as hex} from 'ethers';
import {sha,read,iface} from '../plan.mjs';
import {checkSource,inspectRound,compareRounds,checkQuote,diagnosticFees as fees,
  header,names,hosts,lineage,inBudget,simulatedCall} from './policy.mjs';
import {inspectRound as previous} from '../phase7-alice-review-v3-4/policy.mjs';
import {describe,challenge,authenticate} from './decision.mjs';
import {START_GAP_MS,ROUND_MS} from './cadence.mjs';

assert.equal(process.argv[1],fileURLToPath(import.meta.url),'standalone offline check only');
const source='phase7-alice-review-v3-4/review-d9d1a338357f251ca58be524ca0f476845e2233eb9948b39ec15d6c5d30405ad/incomplete.json';
assert.equal(sha(source),'aa0e974f27837b4dcee3cc094515af60994bbc21942e0ca71400ac05bfb56a04');
for(const name of ['preflight.mjs','ReadViews.sol','views.mjs','cadence.mjs']){
  assert.equal(sha('phase7-alice-review-v3-5/'+name),sha('phase7-alice-review-v3-4/'+name));
}
const {first}=read(source),p=checkSource(first.start);
assert.throws(()=>previous(p,fees,first),/quote/);
const a=inspectRound(p,fees,first);
assert.equal(a.anchor.number,12405309);
assert.equal(Object.keys(a.invariants.state).length,72);
assert.deepEqual(Object.values(a.quotesWeiPerGas),['63100','63100','63100']);
assert.equal(a.anchor.baseFeePerGas,'64561');
const rejected=[];
function reject(label,fn,why){assert.throws(fn,why);rejected.push(label)}
reject('zero quote',()=>checkQuote('0x0',fees),/quote/);
reject('over-cap quote',()=>checkQuote(hex(BigInt(fees.maxFeePerGas)+1n),fees),/quote/);
reject('unaffordable block',()=>inBudget({...a.anchor,baseFeePerGas:'1000000001'},fees),/ceiling/);

// Synthetic B and interval. No fabricated response is written to any live session.
const replies=log=>log.flatMap(g=>g.responses);
const get=(log,n)=>replies(log).find(x=>x.id===n).result;
const path=[get(first.logs.publicnode,3),get(first.logs.publicnode,2)];
for(let i=2;i<=6;i++){
  const prev=path.at(-1);
  path.push({number:hex(a.anchor.number+i),timestamp:hex(a.anchor.timestamp+i*12),
    parentHash:prev.hash,hash:id('OFFLINE ONLY block '+i),baseFeePerGas:hex(64000+i)});
}
const fixed=path.at(-2),last=path.at(-1),delta=START_GAP_MS+10;
const second=structuredClone(first);
second.start+=delta;second.end+=delta;
for(const [name,log] of Object.entries(second.logs)){
  for(const g of log){
    g.startMs+=delta;g.endMs+=delta;
    for(const q of g.requests){
      q.params=q.params.map(v=>v===path[0].number?fixed.number:v);
      const reply=replies([g]).find(x=>x.id===q.id);
      if(q.method==='eth_getBlockByNumber')reply.result=q.id===2?last:fixed;
      if(q.method==='eth_gasPrice')reply.result=hex(64001+names.indexOf(name));
    }
  }
}
const b=inspectRound(p,fees,second);
compareRounds(a,b);
reject('changed state',()=>compareRounds(a,{...b,invariants:{...b.invariants,nonce:10}}),/state/);
const headers=path.map(header);
reject('intervening event',()=>lineage(a.anchor,header(last),headers,[{}],fees),/activity/);
reject('broken ancestry',()=>lineage(a.anchor,header(last),headers.slice(1),[],fees),/fork/);

// Replace the only HTTP entry in this local test process before importing the reader.
// Each request is answered in memory. Unexpected hosts or RPC arguments fail closed.
const checks=Object.fromEntries(names.map(n=>[n,0]));
const tip=header(last),tx=simulatedCall(p,fees,9);
let phase='continuity',fault=false;
const response=(name,q)=>{
  const {method,params}=q;
  if(method==='eth_getBlockByNumber'){
    if(params[0]==='latest'){
      if(phase!=='continuity' && q.id===12){
        assert(names.every(n=>checks[n]>=11));
        if(fault && name==='nodies')return fixed;
      }
      return last;
    }
    return path.find(h=>h.number===params[0]);
  }
  if(method==='eth_getLogs'){
    assert.deepEqual(params,[{address:p.target,fromBlock:path[0].number,toBlock:last.number}]);return [];
  }
  if(method==='eth_chainId')return hex(p.chainId);
  if(method==='eth_getTransactionCount'){
    assert.deepEqual(params,[p.r.nct,q.id===4?last.number:'pending']);return '0x9';
  }
  if(method==='eth_getBalance'){assert.deepEqual(params,[p.r.nct,last.number]);return hex(BigInt(a.invariants.balanceWei))}
  if(method==='eth_getCode'){assert.deepEqual(params,[q.id===7?p.r.nct:p.r.alice,last.number]);return '0x'}
  if(method==='eth_call'){
    if(q.id===11){
      assert.deepEqual(params,[{to:p.target,data:iface.encodeFunctionData('cumulative')},'pending']);
      return iface.encodeFunctionResult('cumulative',[0]);
    }
    assert.deepEqual(params,[tx,q.id===9?'latest':'pending']);return '0x';
  }
  assert.fail('unexpected RPC method');
};
const originalRequest=https.request;
https.request=(options,callback)=>{
  const name=names.find(n=>hosts[n]===options.hostname);
  assert(name);
  const req=new EventEmitter();
  req.setTimeout=()=>{};
  req.end=bytes=>{
    const batch=[JSON.parse(bytes)].flat();
    const result=batch.map(q=>{
      assert.equal(++checks[name],q.id);
      if(phase!=='continuity'&&q.id===12)assert.equal(batch.length,1);
      return {jsonrpc:'2.0',id:q.id,result:response(name,q)};
    });
    const res=Object.assign(new EventEmitter(),{statusCode:200});
    callback(res);
    res.emit('data',Buffer.from(JSON.stringify(result.length===1?result[0]:result)));
    res.emit('end');
  };
  return req;
};
const {bridge,seal}=await import('./reader.mjs');
const start=performance.now(),now=()=>b.end+Math.floor(performance.now()-start);
const ctx={p,f:fees,raw:{},signal:new AbortController().signal,time:now,
  roundUntil:start+ROUND_MS-(b.end-b.start),readUntil:b.start+ROUND_MS};
assert.deepEqual(await bridge(ctx,a,b),tip);
const runSeal=async label=>{
  phase=label;
  for(const n of names)checks[n]=0;
  return seal(ctx,b,tip,label);
};
assert.deepEqual(await runSeal('beforeDecision'),tip);
const review=describe(p,fees,id('offline session'),a,b,tip,id('fixture'),now(),b.start+ROUND_MS);
assert.equal(review.executionAuthorized,false);
assert.equal(review.expiresAtMs,b.start+ROUND_MS);
assert.equal(review.worstCaseWei,fees.maxCostWei);
// Isolated dummy domain for checking binding and rejection only. No real approval.
const dummy={...review,chainId:31337,target:'0x0000000000000000000000000000000000000001',
  issuer:'0x0000000000000000000000000000000000000002'};
const requestAt=now(),packet=challenge(dummy,requestAt);
assert.notEqual(packet.hash,challenge({...dummy,session:id('other session')},requestAt).hash);
reject('expired response',()=>authenticate(packet,null,dummy.expiresAtMs),/expired/);
reject('no signature',()=>authenticate(packet,null,requestAt),/NCT decision/);
// Directly test the post-decision guard in isolation. No positive response is asserted.
assert.deepEqual(await runSeal('afterDecision'),tip);
fault=true;
await assert.rejects(runSeal('afterDecision'),/changed closing tip/);
rejected.push('changed closing tip');
https.request=originalRequest;
assert.equal(sha(source),'aa0e974f27837b4dcee3cc094515af60994bbc21942e0ca71400ac05bfb56a04');
console.log(JSON.stringify({scope:'Offline. No live session or approval. Only A is from Sepolia.',source,
  archiveA:{original:'stopped: quote',replay:'pass',block:a.anchor.number,baseFeeWeiPerGas:a.anchor.baseFeePerGas,
    indicativeQuotesWeiPerGas:a.quotesWeiPerGas,viewsPerProvider:71,estimateGas:a.invariants.estimate},
  syntheticOnly:{secondRoundComparison:true,ancestryAndLogs:true,openingAndClosingGuards:true,
    postDecisionGuardExercisedInIsolation:true,sessionBinding:true,rejected},
  diagnosticLimits:fees,liveV35Result:null,signaturesCreated:0,approvalReceived:false,executionAuthorized:false},null,2));
