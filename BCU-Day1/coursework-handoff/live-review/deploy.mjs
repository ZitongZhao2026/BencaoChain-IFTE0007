// Deployment only. Transport and file checks adapted from the archived readiness.mjs.
// Importing or running without the explicit command argument is entirely offline.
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
const allowed=new Set(['eth_chainId','eth_getBlockByNumber','eth_getTransactionCount','eth_getCode','eth_getBalance','eth_gasPrice','eth_estimateGas','eth_call','eth_getLogs']);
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
const p=JSON.parse(load('deployment-review/proposal.json')),d=expectedDeployment(9);
const {nct,verifier,alice}=roles;
const cap=BigInt(fixed.maxFeePerGas),tip=BigInt(fixed.maxPriorityFeePerGas),gas=44839128;
const creationCall=Object.freeze({from:nct,nonce:hex(9),value:'0x0',data:creation,gas:hex(gas),
 maxFeePerGas:hex(cap),maxPriorityFeePerGas:hex(tip)});
function offline(){
 verifyFiles();
 for(const row of load('EVIDENCE.sha256').trim().split('\n')){
  const [digest,file]=row.split('  ');assert.equal(sha(load(file)),digest,file);
 }
 assert.equal(sha(load('deployment-review/proposal.json')),'af19abd88303bada6583a27801fb6c0d6a180a21617cfd19958b753df00a2de3');
 assert(p.operator===nct&&p.nonce===9&&p.chainId===11155111&&p.recipient===null&&p.valueWei==='0');
 assert(p.creationHash===keccak256(creation)&&p.predictedGate===d.g&&p.predictedChild===d.t);
 assert(p.predictedGateRuntimeHash===d.gateCodeHash&&p.predictedChildRuntimeHash===d.tokenCodeHash);
 assert(p.proposedGasLimit===gas&&p.proposedMaxFeePerGasWei===String(cap)&&p.proposedPriorityFeeCapWei===String(tip));
 assert.equal(formatEther(BigInt(gas)*cap),p.maximumTestETH);
}
const block=t=>['eth_getBlockByNumber',t,false];
const get=(method,a,t)=>['eth_get'+method,a,t];
function checked(h){
 const a=header(h);assert(a.gasLimit>=gas&&BigInt(a.baseFee)+tip<=cap);return a;
}
function agree(rows){
 for(const x of rows)assert.deepEqual(x,rows[0],'nodes disagree');return rows[0];
}
export const previousSeal='22d6c85ebd98ffacb8842ae23f8af1ae27d9605fb55452e6499f2eadc918e679';
export const priorStoppedSeal='9e77d37f0c8eb7179f072cc7c1aa5e5d5a99ac668a5be0558aa1adfc311b1b6a';
export function verifyStoppedSession(){
 assert.deepEqual(fs.readdirSync(path.resolve(dir,'live-review/reviewed-session')).sort(),['01-review-request.json','02-stopped.json']);
 const stoppedManifest=load('live-review/reviewed-evidence.sha256');assert.equal(sha(stoppedManifest),priorStoppedSeal);
 for(const row of stoppedManifest.trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(sha(load('live-review/'+name)),hash);
 }
 const halted=JSON.parse(load('live-review/reviewed-reads/archive.json'));
 assert(halted.stopped==='nodes disagree'&&!halted.observed&&halted.rounds.length===2);

 const prior=path.resolve(dir,'live-review/foreground-session');
 assert.deepEqual(fs.readdirSync(prior).sort(),['01-review-request.json','02-read-result.json','03-presentation-check.json','04-wallet-result.json']);
 const seal=load('live-review/rejected-evidence.sha256');assert.equal(sha(seal),previousSeal);
 for(const row of seal.trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(sha(load('live-review/'+name)),hash);
 }
 const previous=JSON.parse(load('live-review/foreground-session/04-wallet-result.json'));
 const displayed=JSON.parse(load('live-review/foreground-session/03-presentation-check.json'));
 const oldReview=JSON.parse(load('live-review/foreground-session/02-read-result.json'));
 assert(previous.status==='REJECTED'&&previous.hash===null&&previous.receivedBeforeDeadline===false);
 assert(displayed.creationHash===p.creationHash&&displayed.seal===oldReview.sha256&&displayed.account===nct.toLowerCase());
 assert(previous.timeMs>oldReview.review.expiresMs&&Date.now()>previous.timeMs);

 assert.deepEqual(fs.readdirSync(path.resolve(dir,'live-review/aligned-session')).sort(),['01-review-request.json','02-read-result.json']);
 assert.equal(sha(load('live-review/focus-evidence.sha256')),'2f07c767cd8bc844cecc4ae51f9dcce27ec79b954119bf756cf753dac75c62c1');
 for(const row of load('live-review/focus-evidence.sha256').trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(sha(load('live-review/'+name)),hash);
 }
 const closed=JSON.parse(load('live-review/aligned-session/02-read-result.json'));
 assert(closed.review.status==='READS_ONLY_NO_WALLET_RELEASE'&&closed.review.expiresMs<Date.now());
 assert.equal(sha(load('live-review/aligned-reads/archive.json')),closed.sha256);

 assert.deepEqual(fs.readdirSync(path.resolve(dir,'live-review/awake-session')).sort(),['01-review-request.json','02-stopped.json']);
 assert.equal(sha(load('live-review/head-evidence.sha256')),'7f47e0f81d6433f57650113305c9f2a6dab0398585a3ad8e1c8c75c0899a80fc');
 for(const row of load('live-review/head-evidence.sha256').trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(sha(load('live-review/'+name)),hash);
 }
 const split=JSON.parse(load('live-review/awake-reads/archive.json'));
 assert(!split.observed&&split.rounds.length===2&&split.stopped==='nodes disagree');

 const stopped=path.resolve(dir,'live-review/checked-session');
 assert.deepEqual(fs.readdirSync(stopped).sort(),['01-review-request.json','02-stopped.json']);
 assert.equal(sha(load('live-review/sleep-evidence.sha256')),'30ba62c034ebf8958931685ec549a3069dfe24ffbff02631a252fb2830635018');
 for(const row of load('live-review/sleep-evidence.sha256').trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(sha(load('live-review/'+name)),hash);
 }
 const last=JSON.parse(load('live-review/checked-reads/archive.json'));
 assert(!last.observed&&last.rounds.length===1&&last.stopped==='review expired or stopped');
}
verifyStoppedSession();
export async function inspect(connected=()=>true){
 verifyStoppedSession();
 offline();
 const dest=path.resolve(dir,'live-review/matched-reads');
 const old=path.resolve(dir,'live-review/deployment-session');
 assert.deepEqual(fs.readdirSync(old).sort(),['01-review-request.json','02-read-result.json']);
 assert.equal(sha(load('live-review/original-evidence.sha256')),'9197ad9240a2eb8b6e545c585a01086e466a9ca820afff4840ad36de1bdc76d7');
 for(const row of load('live-review/original-evidence.sha256').trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(sha(load('live-review/'+name)),hash);
 }
 fs.mkdirSync(dest,{mode:0o700});
 const evidence={batch:p.batch,scope:'READ_ONLY_CREATE',authorization:false,hosts,logs:{},rounds:[]};
 // Align once, before any RPC. This is scheduling only. Each new observation must be fresh.
 const scheduledFrom=Date.now();
 const slotBase=JSON.parse(load('public-readiness-once/summary.json')).anchor.a.timestamp*1000;
 const delay=((slotBase+9650-scheduledFrom)%12000+12000)%12000;
 if(delay)await sleep(delay);
 const start=Date.now(),tick=performance.now();
 evidence.scheduledFrom=scheduledFrom;evidence.startsAt=start;let end=start+30000,stop=false;
 const guard=()=>{
  const now=Date.now();assert(!stop&&connected()&&start-scheduledFrom<=15000&&Math.abs(now-start-(performance.now()-tick))<1000&&
   now>=Date.parse(dossier.dates.asOf)&&now<Math.min(end,start+120000,fixed.deadline*1000),'review expired or stopped');
 };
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
   catch(e){stop=true;row.failure=e.message;throw e}finally{row.end=Date.now()}
  };
 });
 const all=async fn=>{
  const r=await Promise.allSettled(readers.map(async ask=>{try{return await fn(ask)}catch(e){stop=true;throw e}}));
  const failure=r.find(x=>x.status==='rejected');if(failure)throw failure.reason;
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
  const rows=await all(async ask=>{
   const [b,q]=await ask(block(tag),['eth_gasPrice']);const anchor=checked(b);
   assert(anchor.number>p.snapshot.block);
   assert(anchor.number===high.number-1&&anchor.hash===high.parentHash&&anchor.timestamp<high.timestamp);
   assert(val(q)>0n&&val(q)<=cap);
   const balances=[];
   for(const t of [tag,'latest','pending']){
    const [[n,v],[bn,bv]]=await pair(
     ask(get('TransactionCount',nct,t),get('TransactionCount',verifier,t)),
     ask(get('Balance',nct,t),get('Balance',verifier,t)));
    assert(n===hex(9)&&v===hex(1),'account changed');
    assert(val(bn)>=BigInt(gas)*cap&&val(bv)>0n);balances.push([bn,bv]);
    const codes=await pair(ask(get('Code',nct,t),get('Code',verifier,t)),ask(get('Code',d.g,t),get('Code',d.t,t)));
    assert.deepEqual(codes,[['0x','0x'],['0x','0x']],'code present');
    const [[ac,gn],[tn]]=await pair(ask(get('Code',alice,t),get('TransactionCount',d.g,t)),ask(get('TransactionCount',d.t,t)));
    assert(ac==='0x'&&gn==='0x0'&&tn==='0x0');
    const [r]=await ask(['eth_call',creationCall,t]);assert.equal(keccak256(r),d.gateCodeHash,'creation mismatch');
   }
   const [estimate]=await ask(['eth_estimateGas',{from:nct,nonce:hex(9),data:creation,value:'0x0'},tag]);
   assert(num(estimate)>0&&Math.ceil(num(estimate)*1.2)<=gas,'insufficient margin');
   const [after,pending]=await ask(block(tag),get('TransactionCount',nct,'pending'));
   assert.deepEqual(checked(after),anchor);assert.equal(pending,hex(9));
   return {anchor,q,estimate,balances:agree(balances)};
  });
  const result={began,heads,quotes:rows.map(x=>x.q),...agree(rows.map(({q,...rest})=>rest))};
  evidence.rounds.push(result);return result;
 }
 try{
  const a=await round();
  const until=Math.min(start+120000,a.anchor.timestamp*1000+120000,fixed.deadline*1000);
  while(Date.now()-a.began<61000)await sleep(Math.max(1,61000-(Date.now()-a.began)));
  end=Math.min(until,Date.now()+30000);guard();
  const b=await round();assert(b.began-a.began>=61000&&b.anchor.number>a.anchor.number);
  assert.deepEqual(a.balances,b.balances);assert.equal(a.estimate,b.estimate);
  // Choose the final observation window before reading the common head. Never poll a failed read.
  // Shift first contact with the final tip away from the early propagation interval.
  // A and B start near +9.65 s and +10.65 s. This is not a timeout extension.
  const slotOrigin=Math.max(...b.heads.map(h=>h.timestamp*1000));
  const now=Date.now(),phase=(now-slotOrigin)%12000;
  const due=now+(phase<6750?6750-phase:phase<=7350?0:18750-phase);
  assert(due+17600<end,'no safe observation window');
  // Validate the already fixed prefix while the next head propagates.
  // Each independent read is tied into the closing chain through consecutive parent hashes.
  async function extend(ask,chain,lastNumber){
   for(let n=a.anchor.number+chain.length;n<=lastNumber;n+=2){
    const items=[block(hex(n))];if(n<lastNumber)items.push(block(hex(n+1)));
    for(const x of await ask(...items)){
     const z=checked(x),last=chain.at(-1);assert.equal(z.number,a.anchor.number+chain.length);
     if(last)assert(z.parentHash===last.hash&&z.timestamp>last.timestamp);chain.push(z);
    }
   }
   return chain;
  }
  const prefix=agree(await all(ask=>extend(ask,[],b.anchor.number)));
  assert.deepEqual(prefix[0],a.anchor);assert.deepEqual(prefix.at(-1),b.anchor);
  evidence.prefixVerifiedMs=Date.now();
  while(Date.now()<due)await sleep(due-Date.now());
  evidence.finalHeadPlan={slotOrigin,due,opened:Date.now()};
  assert(Date.now()>=due&&Date.now()-due<1100&&(Date.now()-slotOrigin)%12000<=7900,'missed observation window');
  guard();
  const opening=await all(async ask=>{
   const [c,h]=await ask(['eth_chainId'],block('latest'));assert.equal(c,'0xaa36a7');return checked(h);
  });
  evidence.openingHeads=opening;
  const head=agree(opening);
  assert(head.number>b.anchor.number&&head.number-a.anchor.number<=10);
  const tipDue=performance.now()+1205;
  const pathRows=agree(await all(async ask=>{
   // Nonce, empty code and simulations are independent of the fixed-tip indexing delay.
   // The final tip is still fetched by height after the same 1.205 s guard and re-read by latest.
   const [[pending,latest],[g,t]]=await pair(
    ask(get('TransactionCount',nct,'pending'),get('TransactionCount',nct,'latest')),
    ask(get('Code',d.g,'pending'),get('Code',d.t,'pending')));
   assert.equal(pending,hex(9));assert.equal(latest,pending);
   assert(g==='0x'&&t==='0x');
   const [trial]=await ask(['eth_call',creationCall,'latest']);
   assert.equal(keccak256(trial),d.gateCodeHash);
   while(performance.now()<tipDue)await sleep(Math.ceil(tipDue-performance.now()));
   const [chain,[bn,code]]=await pair(extend(ask,[...prefix],head.number),
     ask(get('Balance',nct,hex(head.number)),get('Code',nct,'pending')));
   assert.equal(bn,b.balances[0]);assert.equal(code,'0x');
   for(const x of [a.anchor,b.anchor,...a.heads,...b.heads,head])assert.deepEqual(chain[x.number-a.anchor.number],x);
   const [[logs],[simulation]]=await pair(
    ask(['eth_getLogs',{fromBlock:hex(a.anchor.number),toBlock:hex(head.number),address:[d.g,d.t]}]),
    ask(['eth_call',creationCall,'pending']));
   assert.deepEqual(logs,[]);assert.equal(keccak256(simulation),d.gateCodeHash);
   return chain;
  }));
  const closing=await all(async ask=>checked((await ask(block('latest')))[0]));
  evidence.closingHeads=closing;assert.deepEqual(agree(closing),head);
  guard();assert(Date.now()<a.anchor.timestamp*1000+120000);
  offline();guard();assert(end-Date.now()>=16000,'insufficient time for human review');evidence.observed={head,pathRows,firstMs:start,secondMs:b.began,firstAnchor:a.anchor,balance:b.balances[0],estimate:b.estimate,checkedMs:Date.now(),expiresMs:end,creationHash:p.creationHash,
   maxCostWei:String(cap*BigInt(gas)),status:'READS_ONLY_NO_WALLET_RELEASE'};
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
offline();
export const config=Object.freeze({p,creationCall});
if(path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 assert.equal(process.argv.length,2);console.log('Offline. New reads require the local human review button.');
}
