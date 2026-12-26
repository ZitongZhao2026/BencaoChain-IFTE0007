// Registration review. Only a single read-only snapshot, never a wallet release.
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
    signal:AbortSignal.timeout(8000),headers:{'Content-Type':'application/json','Accept':'application/json','Content-Length':Buffer.byteLength(body)}},res=>{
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
const check=()=>{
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
async function inspect(){
 check();
 const connected=()=>true;
 const dest=path.resolve(dir,'registration/hash-review');
 fs.mkdirSync(dest,{mode:0o700});
 const evidence={batch:p.batch,scope:'READ_ONLY_ATTEST_PREVIEW',unsignedHash:proposal.unsignedHash,authorization:false,hosts,logs:{},rounds:[]};
 // Align once, before any RPC. This is scheduling only. Each new observation must be fresh.
 const scheduledFrom=Date.now();
 const slotBase=JSON.parse(load('live-review/matched-session/02-read-result.json')).review.head.timestamp*1000;
 const delay=((slotBase+9650-scheduledFrom)%12000+12000)%12000;
 if(delay)await sleep(delay);
 const start=Date.now(),tick=performance.now();
 evidence.scheduledFrom=scheduledFrom;evidence.startsAt=start;let end=start+30000,stop=false;
 const guard=()=>{
  const now=Date.now();assert(!stop&&connected()&&start-scheduledFrom<=15000&&Math.abs(now-start-(performance.now()-tick))<1000&&
   now>=Date.parse(dossier.dates.asOf)&&now<Math.min(end,start+120000,fixed.deadline*1000),'review expired or stopped');
 };
 let primaryFailure;
 const readers=Object.entries(hosts).map(([name,host])=>{
  const log=evidence.logs[name]=[];let next=0,trialDue=0,seq=0;
  return async(...ops)=>{
   assert(ops.length>0&&ops.length<=2&&ops.every(([m])=>allowed.has(m)));
   // Reserve staggered starts before yielding. At most two independent requests per host in flight.
   const trial=ops.some(([m])=>m==='eth_call');
   const due=Math.max(performance.now(),next,trial?trialDue:0);
   next=due+(name==='tenderly'?115*ops.length:100);
   if(trial)trialDue=due+1005;
   while(performance.now()<due)await sleep(Math.ceil(due-performance.now()));
   guard();const row={start:Date.now(),request:ops.map(([method,...params])=>({jsonrpc:'2.0',id:++seq,method,params}))};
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
 async function round(){
  const began=Date.now(),heads=await all(async ask=>{
   const [c,h]=await ask(['eth_chainId'],block('latest'));assert.equal(c,hex(11155111));return checked(h);
  });
  const high=heads.reduce((a,b)=>a.number>=b.number?a:b);
  for(const h of heads)assert(h.number===high.number?h.hash===high.hash:h.number===high.number-1&&h.hash===high.parentHash);
  const tag=hex(high.number-1);await sleep(1205);
  // Bind the exact parent advertised by the head. Check canonical height independently at close.
  // Every provider must identify the same parent before any estimate or simulation.
  const parents=await all(async ask=>{
   const [b,q]=await ask(['eth_getBlockByHash',high.parentHash,false],['eth_gasPrice']);const anchor=checked(b);
   assert(anchor.number>p.snapshot.block);
   assert(anchor.number===high.number-1&&anchor.hash===high.parentHash&&anchor.timestamp<high.timestamp);
   assert(val(q)>0n&&val(q)<=cap);
   return {anchor,q};
  });
  const confirmedParent=agree(parents.map(x=>x.anchor));
  evidence.parent=confirmedParent;
  const rows=await all(async ask=>{
   const [estimate]=await ask(['eth_estimateGas',{from:verifier,to:d.t,nonce:hex(1),data:call.data,value:'0x0'},tag]);
   assert(num(estimate)>0&&Math.ceil(num(estimate)*1.2)<=gas,'insufficient margin');
   const balances=[];
   for(const t of [tag,'latest','pending']){
    const [[n,v],[bn,bv]]=await pair(
     ask(get('TransactionCount',nct,t),get('TransactionCount',verifier,t)),
     ask(get('Balance',nct,t),get('Balance',verifier,t)));
    assert(n===hex(10)&&v===hex(1),'account changed');
    assert(val(bn)>0n&&val(bv)>=BigInt(gas)*cap);balances.push([bn,bv]);
    const codes=await pair(ask(get('Code',nct,t),get('Code',verifier,t)),ask(get('Code',d.g,t),get('Code',d.t,t)));
    assert.deepEqual(codes,[['0x','0x'],[d.gateCode,d.tokenCode]],'unexpected code');
    const [[ac,gn],[tn]]=await pair(ask(get('Code',alice,t),get('TransactionCount',d.g,t)),ask(get('TransactionCount',d.t,t)));
    assert(ac==='0x'&&gn==='0x2'&&tn==='0x1');
    const [r]=await ask(['eth_call',call,t]);assert.equal(r,'0x','attest failed');
   }
   for(const v of views){
    const [data]=await ask(['eth_call',v.input,tag]);assert.equal(data,v.expected,'unexpected contract state');
   }
   return {estimate,balances:agree(balances)};
  });
  const result={began,heads,anchor:confirmedParent,quotes:parents.map(x=>x.q),...agree(rows)};
  const anchor=result.anchor;
  const intervals=history(p.snapshot.block,anchor.number,[d.g,d.t]);
  evidence.intervals=intervals;
  for(const filter of intervals)await all(async ask=>{
   const [logs]=await ask(['eth_getLogs',filter]);assert.deepEqual(logs,[]);
  });
  await all(async ask=>{
   const [after,pending]=await ask(block(tag),get('TransactionCount',verifier,'pending'));
   assert.deepEqual(checked(after),anchor);assert.equal(pending,hex(1));
  });
  evidence.rounds.push(result);return result;
 }
 try{
  const a=await round();
  check();guard();
  evidence.observed={status:'SNAPSHOT_ONLY_NO_RELEASE',at:a.anchor,estimate:num(a.estimate),verifierBalanceWei:String(val(a.balances[1])),
     expectedNonce:1,tokenChecks:71,gateChecks:19,simulations:['fixed','latest','pending'],authorization:false};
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
if(process.argv.length===3&&process.argv[2]==='--read-once')await inspect();
else {assert.equal(process.argv.length,2);console.log('Offline only',proposal.requestID,views.length);}
