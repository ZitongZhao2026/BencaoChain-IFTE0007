// Candidate pre-approval policy. This module never grants permission to execute.
import {groupedBody,expandValues,groupedCount} from './views.mjs';
import {FIXED_WAIT_MS,START_GAP_MS,ROUND_MS} from './cadence.mjs';
import fs from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {keccak256,id,isHexString,ZeroHash,toQuantity as hex} from 'ethers';
import {sha,read,iface,freshness,sec,b,a,must} from '../plan.mjs';
import {queries,compare} from '../states.mjs';
import {inspectHold} from '../phase6-alice-control/entry.mjs';
import {slot} from '../phase6-alice-control/once.mjs';
import {rpc,agree,publicPlan} from '../phase6-rpc-selection-20261224T0934Z/review-only.mjs';

export const hosts=Object.freeze({publicnode:'ethereum-sepolia-rpc.publicnode.com',
  nodies:'ethereum-sepolia-public.nodies.app', tenderly:'sepolia.gateway.tenderly.co'});
export const names=Object.freeze(Object.keys(hosts));
export const deadline=Math.min(sec(b.issuanceCutoff),sec(b.bookEnd),sec(a.expires))*1000;
const pins={
  'plan.mjs':'f2a8f4f7b481d76607ec39a65f8d37bc23393c0000d7f73d0f3c2b94f49a06a6',
  'states.mjs':'c9636fd19fc5ec64a72a6ec83ef9e300d0f9de8867df6cec0e51dbc34421a3a3',
  'phase6-alice-control/entry.mjs':'488c44bce325d8b84157929536405ac41b912abc522ed3b6e587b9fa08afd3fb',
  'phase6-alice-control/once.mjs':'b261f3d2ac3dcf4414ec1e16e35313376f330ae2b21b25df10a1878c152167a6',
  'phase6-rpc-selection-20261224T0934Z/review-only.mjs':'497a275681bdc9a344393dc8fe30d841e132464dea2f08036cd045bbe410bc83'
};
export function checkSource(now){
  for(const [path,digest] of Object.entries(pins))must(sha(path)===digest,'dependency changed '+path);
  must(freshness(Math.floor(now/1000)).limit===75 && now<deadline,'batch expired');
  const p=publicPlan(),hold=inspectHold();
  must(hold.status==='HELD_AFTER_CANCELLATION' && hold.request===p.request &&
    hold.callDigest===p.calls.issue.digest && hold.executionAuthorized===false,'hold');
  const {dir}=slot({chainId:p.chainId,contract:p.target,request:p.request});
  const {dev,ino}=fs.statSync(dir,{bigint:true});
  must(id(dev+'/'+ino)==='0x8bf2affcc3567da9b58001f43531490bc578e340c814bab0e5222368114929aa'
    && same(fs.readdirSync(dir),['hold.json']),'unknown or replaced store');
  const q=read('phase6-alice-review-20261223T2202Z/proposal.json');
  const args=Array.from(iface.decodeFunctionData('issue',p.calls.issue.data),String);
  must(same(args,[p.r.alice,'12','8',p.request,p.schedule,p.proof,'1',String(deadline/1000)])
    && p.chainId===11155111 && q.calldata===p.calls.issue.data && q.executionAuthorized===false,'Alice intent');
  return p;
}
// Fixed historical diagnostic envelope. No RPC quote can modify these fields.
export const diagnosticFees=Object.freeze({gasLimit:737070,maxFeePerGas:'2000000000',
  maxPriorityFeePerGas:'1000000000',maxCostWei:'1474140000000000'});
export function costs(f){
  must(same(Object.keys(f).sort(),['gasLimit','maxCostWei','maxFeePerGas','maxPriorityFeePerGas']),'fee fields');
  const wei=x=>{must(typeof x==='string' && /^(0|[1-9]\d{0,76})$/.test(x),'fee unit');return BigInt(x)};
  const fee=wei(f.maxFeePerGas), tip=wei(f.maxPriorityFeePerGas);
  must(Number.isSafeInteger(f.gasLimit)&&f.gasLimit>0&&fee>0n&&tip<=fee,'fee limit');
  const total=fee*BigInt(f.gasLimit);
  must(total<=wei(f.maxCostWei),'maximum cost exceeded');
  return total;
}
export function header(h){
  const num=x=>{const n=Number(x);must(Number.isSafeInteger(n)&&n>=0&&hex(n)===x,'block encoding');return n};
  for(const x of [h.hash,h.parentHash])must(isHexString(x,32)&&x!==ZeroHash,'block hash');
  return {number:num(h.number),hash:h.hash,parentHash:h.parentHash,timestamp:num(h.timestamp),
    baseFeePerGas:String(num(h.baseFeePerGas))};
}
// eth_gasPrice has no block parameter. Keep each quote outside the invariant
// state. Actual affordability uses the base fee of every identified block.
export function checkQuote(raw,f){
  const value=quantity(raw);
  must(value>0n && value<=BigInt(f.maxFeePerGas),'invalid or over-budget RPC quote');
  return String(value);
}
export function inBudget(h,f){
  must(BigInt(h.baseFeePerGas)+BigInt(f.maxPriorityFeePerGas)<=BigInt(f.maxFeePerGas),'base fee exceeds ceiling');
}
export function simulatedCall(p,f,nonce){
  return {from:p.r.nct,to:p.target,data:p.calls.issue.data,value:'0x0',gas:hex(f.gasLimit),
    nonce:hex(nonce),maxFeePerGas:hex(BigInt(f.maxFeePerGas)),maxPriorityFeePerGas:hex(BigInt(f.maxPriorityFeePerGas))};
}
export function body(p,f,tag,nonce){
  const tx={from:p.r.nct,to:p.target,data:p.calls.issue.data,value:'0x0'};
  return [...[p.target,p.r.nct,p.r.alice].map(addr=>['eth_getCode',addr,tag]),
    ['eth_getBalance',p.r.nct,tag],['eth_estimateGas',tx,tag],['eth_gasPrice'],
    ...[tag,'latest','pending'].map(at=>['eth_call',simulatedCall(p,f,nonce),at]),
    ['eth_call',{to:p.target,data:iface.encodeFunctionData('cumulative')},'pending'],
    ...queries(p).map(([,fn,args])=>['eth_call',{to:p.target,data:iface.encodeFunctionData(fn,args)},tag]),
    ...['latest','pending'].map(at=>['eth_getTransactionCount',p.r.nct,at]),['eth_getBlockByNumber',tag,false]];
}
// The only acceptable disagreement at discovery is one direct successor.
// Every provider must then independently return the chosen header twice by height.
export function selectAnchor(tops,now){
  must(tops.length===names.length,'three tips required');
  const sorted=[...tops].sort((x,y)=>x.number-y.number),low=sorted[0],high=sorted.at(-1);
  must(high.number-low.number<=1,'head spread');
  for(const h of sorted){
    must(same(h,h.number===low.number?low:high),'conflicting block headers');
    must(h.timestamp*1000<=now && now-h.timestamp*1000<=120000,'stale tip');
  }
  if(high.number!==low.number)must(high.parentHash===low.hash && high.timestamp>low.timestamp,'unlinked successor');
  // Commit before querying any fixed height. In the split case the lower
  // head is already the parent. Never step down twice or retry an unavailable block.
  must(low.number>12405122 && high.number-1>12405122,'old discovery height');
  return {number:high.number-1,hash:high.parentHash,highest:high,
    observedParent:low.number===high.number?null:low};
}
export function confirmAnchor(plan,fixed,now,f){
  const h=header(fixed);
  must(h.number===plan.number && h.hash===plan.hash && h.timestamp<plan.highest.timestamp,
    'wrong parent block');
  must(!plan.observedParent || same(h,plan.observedParent),'observed parent changed');
  must(h.timestamp*1000<=now && now-h.timestamp*1000<=120000,'stale parent');
  inBudget(h,f);
  return h;
}
// The wall-clock log must also show that every initial fixed read followed
// the last discovery response. The live reader waits on a monotonic clock.
export function checkTiming(r){
  const rows=names.map(name=>r.logs[name]);
  const latestEnd=Math.max(...rows.map(log=>log[0].endMs));
  for(const [head,fixed] of rows){
    must(head.requests.length===2 && fixed.requests.length===2 &&
      [head.startMs,head.endMs,fixed.startMs,fixed.endMs].every(Number.isSafeInteger) &&
      r.start<=head.startMs && head.startMs<=head.endMs &&
      fixed.startMs-latestEnd>=FIXED_WAIT_MS && fixed.startMs<=fixed.endMs &&
      fixed.endMs<=r.end,'fixed read timing');
  }
}
function quantity(x){
  must(typeof x==='string' && /^0x(0|[1-9a-f][0-9a-f]*)$/.test(x),'RPC quantity');
  return BigInt(x);
}
// Verify actual wire requests first. Decode the same 88 logical observations on every node.
// No input rewriting, old-response substitution, or exception for a failed pending call.
function unpack(log,name){
  const requests=[],values=[];
  for(const g of log){
    const answers=Array.isArray(g.responses)?g.responses:[g.responses];
    must(!g.failure && g.http===200 && answers.length===g.requests.length && answers.length>0,'incomplete RPC');
    for(const req of g.requests){
      const found=answers.filter(a=>a?.id===req.id);
      must(found.length===1&&found[0].jsonrpc==='2.0'&&found[0].result!=null&&!('error' in found[0]),'RPC unavailable');
      requests.push(req);values.push(found[0].result);
    }
  }
  must(requests.length===(name==='tenderly'?groupedCount:88),'RPC count');
  return {requests,values};
}
export function inspectRound(p,f,r){
  const total=costs(f);
  must(same(Object.keys(r.logs).sort(),[...names].sort()),'three providers required');
  must(Number.isSafeInteger(r.start)&&Number.isSafeInteger(r.end)&&r.end>=r.start && r.end-r.start<ROUND_MS
    && r.end<deadline,'round age');
  const parsed=names.map(name=>unpack(r.logs[name],name));
  checkTiming(r);
  const plan=selectAnchor(parsed.map(x=>header(x.values[1])),r.end);
  const highest=plan.highest,anchor=confirmAnchor(plan,parsed[0].values[2],r.end,f);
  const tag=hex(plan.number), nonce=9;
  const rest=body(p,f,tag,nonce);
  const quotesWeiPerGas={};
  const nodes=parsed.map(({requests,values},i)=>{
    const grouped=names[i]==='tenderly';
    const expected=rpc([['eth_chainId'],['eth_getBlockByNumber','latest',false],
      ['eth_getBlockByNumber',tag,false],['eth_getTransactionCount',p.r.nct,tag],
      ...(grouped?groupedBody(p,tag,rest):rest)]);
    must(same(requests,expected)&&values[0]===hex(p.chainId),'chain or request mismatch');
    const v=grouped?expandValues(values):values;
    must(v.length===88,'observation count');
    must(same(confirmAnchor(plan,v[2],r.end,f),anchor)&&same(header(v[87]),anchor),'anchor changed');
    must(v[3]===hex(nonce)&&v[85]===v[3]&&v[86]===v[3],'issuer nonce');
    must(keccak256(v[4])===p.runtimeHash&&v[5]==='0x'&&v[6]==='0x','code');
    const balance=quantity(v[7]),estimate=quantity(v[8]);
    must(estimate>0n&&estimate<=BigInt(f.gasLimit)&&balance>=total,'gas or balance');
    quotesWeiPerGas[names[i]]=checkQuote(v[9],f);
    must(v[10]==='0x'&&v[11]==='0x'&&v[12]==='0x'&&v[13]===iface.encodeFunctionResult('cumulative',[0]),'simulation');
    const state={runtimeHash:p.runtimeHash};
    for(const [j,[k,fn]] of queries(p).entries()){
      const raw=v[14+j],out=iface.decodeFunctionResult(fn,raw);
      must(iface.encodeFunctionResult(fn,out)===raw,'non-canonical '+k);
      const numbers=Array.from(out,x=>{
        if(typeof x!=='bigint')return x;
        must(Number.isSafeInteger(Number(x)),'unsafe counter');return Number(x);
      });
      state[k]=numbers.length===1?numbers[0]:numbers;
    }
    must(Object.keys(state).length===72,'full checks required');
    compare(p,'attest',state);
    return {provider:names[i],chainId:p.chainId,nonce,pendingNonce:nonce,balanceWei:String(balance),
      estimate:Number(estimate),state,callDigest:p.calls.issue.digest,fixed:'pass',latest:'pass',pending:'pass'};
  });
  inBudget(anchor,f);inBudget(highest,f);
  const {provider,...invariants}=agree(nodes)[0];
  return {anchor,highest,quotesWeiPerGas,invariants,start:r.start,end:r.end,rawDigest:id(JSON.stringify(r.logs))};
}
export function compareRounds(first,last){
  must(first.end<=last.start && last.start-first.start>=START_GAP_MS,'premature second round');
  must(last.end-first.start<120000 && last.end-first.anchor.timestamp*1000<120000,'review expired');
  must(same(first.invariants,last.invariants),'state, balance, nonce or gas estimate changed');
  must(last.anchor.number>=first.highest.number && last.anchor.number-first.anchor.number<=10,'block range');
  if(last.anchor.number===first.highest.number)must(same(last.anchor,first.highest),'round fork');
}
// Require the full ancestry, not just an increasing height. The interval is inclusive
// of the two anchors. An empty log set is mandatory for all intervening blocks.
export function lineage(first,last,headers,logs,f){
  must(last.number>=first.number && last.number-first.number<=10,'lineage range');
  must(Array.isArray(logs)&&logs.length===0,'contract activity');
  must(same(headers[0],first)&&same(headers.at(-1),last)&&headers.length===last.number-first.number+1,'fork or missing block');
  for(const [i,h] of headers.entries()){
    inBudget(h,f);
    if(i)must(h.number===headers[i-1].number+1&&h.parentHash===headers[i-1].hash&&
      h.timestamp>headers[i-1].timestamp,'non-canonical succession');
  }
}

