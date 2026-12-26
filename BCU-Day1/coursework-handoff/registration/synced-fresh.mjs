// Two new independent read-only rounds for one exact registration, after a recorded operator decision.
import {history} from './ranges.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import https from 'node:https';
import assert from 'node:assert/strict';
import {setTimeout as sleep} from 'node:timers/promises';
import {performance} from 'node:perf_hooks';
import {toQuantity as hex,keccak256,formatEther} from 'ethers';
import {expectedDeployment,roles,creation,dossier,fixed,terms,sha} from '../prepare.mjs';
const dir=fileURLToPath(new URL('../',import.meta.url));
const hosts={publicnode:'ethereum-sepolia-rpc.publicnode.com',nodies:'ethereum-sepolia-public.nodies.app',tenderly:'sepolia.gateway.tenderly.co'};
const allowed=new Set(['eth_chainId','eth_getBlockByNumber','eth_getBlockByHash','eth_getTransactionCount','eth_getCode','eth_getBalance','eth_gasPrice','eth_estimateGas','eth_call','eth_getLogs']);
const load=f=>fs.readFileSync(path.resolve(dir,f),'utf8');
function verifyFiles(){
 assert.equal(load('Terms.sol'),terms);assert.deepEqual(JSON.parse(load('review.json')),dossier);
 assert.equal(JSON.parse(load('checks.json')).initHash,keccak256(creation));
 assert.equal(sha(load('../sepolia-v3/phase6-alice-control/store/hold.json')),'db5a998b1b6bb62cae20222785e96a90e1cd18335577445155e1e72500824b25');
 assert.deepEqual(fs.readdirSync(path.resolve(dir,'../sepolia-v3/phase6-alice-control/store')),['hold.json']);
 assert(!fs.existsSync(path.resolve(dir,'../sepolia-v3/phase7-alice-review-v3/active-review')));
 for(const row of load('SHA256SUMS').trim().split('\n')){
  const [digest,file]=row.split('  ');assert.equal(sha(load(file)),digest,file);
 }
}
function send(host,entry){
 const body=JSON.stringify(entry.request.length===1?entry.request[0]:entry.request);
 return new Promise((resolve,reject)=>{
  const req=https.request({hostname:host,path:'/',port:443,method:'POST',agent:false,rejectUnauthorized:true,
    signal:AbortSignal.timeout(8000),headers:{'Cache-Control':'no-cache, no-store, max-age=0','Pragma':'no-cache','Content-Type':'application/json','Accept':'application/json','Content-Length':Buffer.byteLength(body)}},res=>{
    entry.status=res.statusCode;const chunks=[];let bytes=0;
    res.on('error',reject);
    res.on('data',chunk=>{bytes+=chunk.length;if(bytes>1500000)res.destroy(Error('oversized result'));else chunks.push(chunk)});
    res.on('end',()=>{
     try{
      const raw=Buffer.concat(chunks).toString('utf8');
      try{entry.reply=JSON.parse(raw)}catch{entry.reply=raw.slice(0,500)}
      assert.equal(res.statusCode,200,'http failure');
      const rows=Array.isArray(entry.reply)?entry.reply:[entry.reply];
      assert.equal(rows.length,entry.request.length);
      resolve(entry.request.map(r=>{
        const matches=rows.filter(x=>x.id===r.id);assert.equal(matches.length,1);
        const x=matches[0];assert(x.jsonrpc==='2.0'&&x.result!=null&&!('error' in x),r.method+' failed');
        return x.result;
      }));
     }catch(error){reject(error)}
    });
  });
  req.on('error',reject);req.end(body);
 });
}
const num=x=>{const n=Number(x);assert(Number.isSafeInteger(n)&&n>=0&&hex(n)===x);return n};
const val=x=>{const n=BigInt(x);assert(n>=0n&&hex(n)===x);return n};
const header=h=>{
 for(const s of [h.hash,h.parentHash])assert(/^0x[0-9a-f]{64}$/.test(s)&&BigInt(s)>0n);
 const timestamp=num(h.timestamp);assert(timestamp*1000<=Date.now() && Date.now()-timestamp*1000<120000);
 return {number:num(h.number),hash:h.hash,parentHash:h.parentHash,timestamp,gasLimit:num(h.gasLimit),baseFee:val(h.baseFeePerGas).toString()};
};
import {d,gas,cap,tip,call,views,proposal} from './assess.mjs';
const {nct,verifier,alice}=roles;
const p={batch:proposal.batch,snapshot:{block:proposal.referenceBefore.block}};
export const check=()=>{
 const m=load('registration/hash-review.sha256');
 assert.equal(sha(m),'fef6c1f84b735d60e797b842c12f5bfdb7e199a1f69f6066fe8e0391d0e1d802');
 for(const row of m.trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(sha(load('registration/'+name)),hash);
 }
 assert.equal(sha(load('registration/verifier-identity/verified.json')),'598779c44a38b9f5f30876afad2782f9fe518d745b030e71becb3ac0a71ffce5');
 const identity=JSON.parse(load('registration/verifier-identity/verified.json'));
 assert.deepEqual(identity.accounts,[verifier.toLowerCase()]);assert.equal(identity.chainId,11155111);
 const snapshot=JSON.parse(load('registration/segmented.json'));
 assert.equal(snapshot.through,12409890);assert(!snapshot.submitted&&snapshot.common.estimate===1354392);
 assert.equal(proposal.maximumCostWei,'2700000000000000');
 verifyFiles();
 for(const row of load('registration/initial-review.sha256').trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(sha(load('registration/'+name)),hash);
 }
 for(const row of load('registration/estimated-review.sha256').trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(sha(load('registration/'+name)),hash);
 }
 assert.deepEqual(proposal,JSON.parse(load('registration/estimated-review/proposal.json')));
 for(const row of load('registration/independent-review.sha256').trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(sha(load('registration/'+name)),hash);
 }
 assert.deepEqual(proposal,JSON.parse(load('registration/independent-review/proposal.json')));
 for(const row of load('registration/segmented-review.sha256').trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(sha(load('registration/'+name)),hash);
 }
 assert.deepEqual(proposal,JSON.parse(load('registration/segmented-review/proposal.json')));
 const old=JSON.parse(load('registration/initial-review/proposal.json'));
 assert(old.requestID===proposal.requestID&&old.unsignedHash!==proposal.unsignedHash);
 assert.deepEqual({...old.call,gas:call.gas,maxFeePerGas:call.maxFeePerGas},call);
 assert.deepEqual(JSON.parse(load('registration/proposal.json')),proposal);
 assert(!proposal.approved&&!proposal.submitted&&proposal.call.from===verifier&&proposal.call.to===d.t);
 assert(Date.now()>=Date.parse(proposal.backing.asOf)&&Date.now()<fixed.deadline*1000);
};
const block=t=>['eth_getBlockByNumber',t,false];
const get=(method,a,t)=>['eth_get'+method,a,t];
function checked(h){
 const a=header(h);assert(a.gasLimit>=gas&&BigInt(a.baseFee)+tip<=cap);return a;
}
function agree(rows){
 for(const x of rows)assert.deepEqual(x,rows[0],'nodes disagree');return rows[0];
}
export async function inspect(connected,decision){
 check();
 const intent=JSON.parse(load('registration/synced-approval/session/01-review-request.json'));
 assert.deepEqual(intent.proposal,proposal);assert.deepEqual(intent.request,decision);
 assert(intent.timeMs<=Date.now()&&Date.now()-intent.timeMs<3000&&decision.unsignedHash===proposal.unsignedHash);
 assert.equal(decision.action,'CONDITIONAL_APPROVAL_ONE_ATTEST_ONLY_PERSONAL_WALLET_CONFIRMATION_REQUIRED');
 const dest=path.resolve(dir,'registration/synced-approval/reads');
 fs.mkdirSync(dest,{mode:0o700});
 const evidence={batch:p.batch,scope:'ATTEST_REVIEW_ONLY',unsignedHash:proposal.unsignedHash,authorization:false,hosts,logs:{},rounds:[]};
 // Align once, before any RPC. This is scheduling only. Each new observation must be fresh.
 const scheduledFrom=Date.now();
 const slotBase=JSON.parse(load('live-review/matched-session/02-read-result.json')).review.head.timestamp*1000;
 const delay=((slotBase+7550-scheduledFrom)%12000+12000)%12000;
 if(delay)await sleep(delay);
 const start=Date.now(),tick=performance.now();
 evidence.scheduledFrom=scheduledFrom;evidence.startsAt=start;let end=start+30000,stop=false;
 const guard=()=>{
  const now=Date.now();assert(!stop&&connected()&&start-scheduledFrom<=15000&&Math.abs(now-start-(performance.now()-tick))<1000&&
   now>=Date.parse(dossier.dates.asOf)&&now<Math.min(end,start+120000,fixed.deadline*1000),'review expired or stopped');
 };
 let primaryFailure;
 const readers=Object.entries(hosts).map(([name,host])=>{
  const log=evidence.logs[name]=[];let next=0,trialDue=0,historyDue=0,seq=0;
  return async(...ops)=>{
   assert(ops.length>0&&ops.length<=2&&ops.every(([m])=>allowed.has(m)));
   // Reserve staggered starts before yielding. At most two independent requests per host in flight.
   const trial=ops.some(([m])=>m==='eth_call');
   if(trial)while(performance.now()<trialDue)await sleep(Math.ceil(trialDue-performance.now()));
   // Limit historical log starts independently of the simulation queue.
   // Keep every interval, including both boundary blocks. Never replay a failed request.
   const paced=name==='tenderly'&&ops.some(([m])=>m==='eth_getLogs');
   if(paced)while(performance.now()<historyDue)await sleep(Math.ceil(historyDue-performance.now()));
   const due=Math.max(performance.now(),next);
   next=due+(name==='tenderly'?115*ops.length:100);
   if(trial)trialDue=due+1005;
   while(performance.now()<due)await sleep(Math.ceil(due-performance.now()));
   guard();
   if(paced)historyDue=performance.now()+450;
   const row={start:Date.now(),request:ops.map(([method,...params])=>({jsonrpc:'2.0',id:++seq,method,params}))};
   log.push(row);
   try {const answer=await send(host,row);guard();return answer}
   catch(e){primaryFailure??=new Error(name+' '+e.message);stop=true;row.failure=e.message;throw e}finally{row.end=Date.now()}
  };
 });
 const all=async fn=>{
  const r=await Promise.allSettled(readers.map(async ask=>{try{return await fn(ask)}catch(e){primaryFailure??=e;stop=true;throw e}}));
  const failure=r.find(x=>x.status==='rejected');if(failure)throw primaryFailure??failure.reason;
  guard();return r.map(x=>x.value);
 };
 // Wait for both members even on failure so no response may arrive after archiving.
 async function pair(left,right){
  const both=await Promise.allSettled([left,right]);
  for(const r of both)if(r.status==='rejected')throw r.reason;
  return both.map(r=>r.value);
 }
 async function round(first){
  const began=Date.now(),heads=await all(async ask=>{
   const [c,h]=await ask(['eth_chainId'],block('latest'));assert.equal(c,hex(11155111));return checked(h);
  });
  const high=heads.reduce((a,b)=>a.number>=b.number?a:b);
  for(const h of heads)assert(h.number===high.number?h.hash===high.hash:h.number===high.number-1&&h.hash===high.parentHash,
    'Opening heads must match or be one direct parent apart: '+heads.map(x=>x.number).join(','));
  const tag=hex(high.number-1);await sleep(1205);
  // Bind the exact parent advertised by the head. Check canonical height independently at close.
  // Every provider must identify the same parent before any estimate or simulation.
  const parents=await all(async ask=>{
   const [b,q]=await ask(['eth_getBlockByHash',high.parentHash,false],['eth_gasPrice']);const anchor=checked(b);
   assert(anchor.number>12409890);
   assert(anchor.number===high.number-1&&anchor.hash===high.parentHash&&anchor.timestamp<high.timestamp);
   assert(val(q)>0n&&val(q)<=cap);
   return {anchor,q};
  });
  const confirmedParent=agree(parents.map(x=>x.anchor));
  if(first)assert(confirmedParent.number>first.anchor.number&&confirmedParent.number-first.anchor.number<10);
  const intervals=history(first?first.anchor.number:p.snapshot.block,confirmedParent.number,[d.g,d.t]);
  const rows=await all(async ask=>{
   const [estimate]=await ask(['eth_estimateGas',{from:verifier,to:d.t,nonce:hex(1),data:call.data,value:'0x0'},tag]);
   assert(num(estimate)>0&&Math.ceil(num(estimate)*1.2)<=gas,'insufficient margin');
   const balances=[];
   async function simulate(){
    for(const view of views){
     const [result]=await ask(['eth_call',view.input,tag]);
     assert.equal(result,view.expected,'unexpected contract state');
    }
    for(const t of [tag,'latest','pending']){
     const [out]=await ask(['eth_call',call,t]);assert.equal(out,'0x','registration simulation failed');
    }
   }
   async function state(){
    for(const t of [tag,'latest','pending']){
     const [n,v]=await ask(get('TransactionCount',nct,t),get('TransactionCount',verifier,t));
     assert(n===hex(10)&&v===hex(1),'account changed');
     const [bn,bv]=await ask(get('Balance',nct,t),get('Balance',verifier,t));
     assert(val(bn)>0n&&val(bv)>=BigInt(gas)*cap);balances.push([bn,bv]);
     assert.deepEqual(await ask(get('Code',nct,t),get('Code',verifier,t)),['0x','0x']);
     const [g,tok]=await ask(get('Code',d.g,t),get('Code',d.t,t));
     assert(g===d.gateCode&&tok===d.tokenCode,'unexpected code');
     const [ac,gn]=await ask(get('Code',alice,t),get('TransactionCount',d.g,t));
     const [tn]=await ask(get('TransactionCount',d.t,t));
     assert(ac==='0x'&&gn==='0x2'&&tn==='0x1');
    }
    for(const filter of intervals){
     const [logs]=await ask(['eth_getLogs',filter]);assert.deepEqual(logs,[],'unexpected event');
    }
    return first?extend(ask,[],first.anchor.number,confirmedParent.number):[];
   }
   const protect=task=>task().catch(e=>{primaryFailure??=e;stop=true;throw e});
   const [,prefix]=await pair(protect(simulate),protect(state));
   const [after,pending]=await ask(block(tag),get('TransactionCount',verifier,'pending'));
   assert.deepEqual(checked(after),confirmedParent);assert.equal(pending,hex(1));
   return {estimate,balances:agree(balances),prefix};
  });
  const result={began,heads,anchor:confirmedParent,intervals,quotes:parents.map(x=>x.q),...agree(rows)};
  evidence.rounds.push(result);return result;
 }
 async function extend(ask,chain,from,through){
  for(let n=from+chain.length;n<=through;n+=2){
   const args=[block(hex(n))];if(n<through)args.push(block(hex(n+1)));
   for(const raw of await ask(...args)){
    const h=checked(raw),prev=chain.at(-1);assert.equal(h.number,from+chain.length);
    if(prev)assert(h.parentHash===prev.hash&&h.timestamp>prev.timestamp);
    chain.push(h);
   }
  }
  return chain;
 }
 try{
  const a=await round(null);
  const limit=Math.min(start+120000,a.anchor.timestamp*1000+120000,fixed.deadline*1000);
  while(Date.now()<a.began+61000)await sleep(a.began+61000-Date.now());
  end=Math.min(limit,Date.now()+30000);guard();
  const b=await round(a);
  assert(b.began-a.began>=61000&&b.anchor.number>a.anchor.number);
  assert.deepEqual(a.balances,b.balances);assert.equal(a.estimate,b.estimate);
  assert.deepEqual(b.prefix[0],a.anchor);assert.deepEqual(b.prefix.at(-1),b.anchor);
  const phase=(Date.now()-slotBase)%12000;
  // Schedule the closing checks once, so the wallet comparison falls later in the same slot.
  // Do not wait on a mismatch or substitute an older head.
  if(phase<6750)await sleep(6750-phase);
  guard();
  const opening=await all(async ask=>{
   const [id,h]=await ask(['eth_chainId'],block('latest'));assert.equal(id,hex(11155111));return checked(h);
  });
  evidence.openingHeads=opening;
  const head=agree(opening);assert(head.number>b.anchor.number&&head.number-a.anchor.number<=10);
  const due=performance.now()+1205;
  const pathRows=agree(await all(async ask=>{
   async function finalCalls(){
    for(const t of ['latest','pending']){
     const [out]=await ask(['eth_call',call,t]);assert.equal(out,'0x');
    }
   }
   async function ancestry(){
    const [n,v]=await ask(get('TransactionCount',verifier,'latest'),get('TransactionCount',verifier,'pending'));assert.equal(n,hex(1));assert.equal(v,n);
    const [g,t]=await ask(get('Code',d.g,'pending'),get('Code',d.t,'pending'));assert(g===d.gateCode&&t===d.tokenCode);
    const [code,seq]=await ask(get('Code',verifier,'pending'),get('TransactionCount',nct,'pending'));
    assert(code==='0x'&&seq===hex(10));
    while(performance.now()<due)await sleep(Math.ceil(due-performance.now()));
    const chain=await extend(ask,[...b.prefix],a.anchor.number,head.number);
    for(const z of [a.anchor,b.anchor,...a.heads,...b.heads,head])assert.deepEqual(chain[z.number-a.anchor.number],z);
    const [logs,balance]=await ask(['eth_getLogs',{fromBlock:hex(a.anchor.number),toBlock:hex(head.number),address:[d.g,d.t]}],get('Balance',verifier,hex(head.number)));
    assert.deepEqual(logs,[]);assert.equal(balance,b.balances[1]);
    return chain;
   }
   const protect=task=>task().catch(e=>{primaryFailure??=e;stop=true;throw e});
   const [,chain]=await pair(protect(finalCalls),protect(ancestry));return chain;
  }));
  const closing=await all(async ask=>checked((await ask(block('latest')))[0]));
  evidence.closingHeads=closing;assert.deepEqual(agree(closing),head);
  check();guard();assert(end-Date.now()>=16000,'insufficient remaining review time');
  evidence.observed={head,pathRows,firstMs:start,secondMs:b.began,firstAnchor:a.anchor,balance:b.balances[1],
   estimate:b.estimate,checkedMs:Date.now(),expiresMs:end,unsignedHash:proposal.unsignedHash,requestID:proposal.requestID,
   maxCostWei:proposal.maximumCostWei,status:'READ_ONLY_FRESH_CHECKS_COMPLETE'};
 }catch(e){evidence.stopped=String(e.message||"unknown failure").slice(0,300);delete evidence.observed}
 finally{
  evidence.finishedMs=Date.now();
  const fd=fs.openSync(path.join(dest,'archive.json'),'wx',0o600);
  try{fs.writeFileSync(fd,JSON.stringify(evidence,null,2)+'\n');fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  console.log(evidence.stopped||evidence.observed?.status);
 }
 if(evidence.stopped||!evidence.observed)throw Error('Review stopped. Check the archived results.');
 guard();return evidence.observed;
}
check();
// No standalone entry. Only the recorded human decision can start a review.
