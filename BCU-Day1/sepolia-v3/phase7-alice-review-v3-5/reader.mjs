// No send/sign/account methods. No endpoints, requests, summaries or clocks supplied by the caller.
import {groupedBody} from './views.mjs';
import https from 'node:https';
import {setTimeout as sleep} from 'node:timers/promises';
import {isDeepStrictEqual as same} from 'node:util';
import {toQuantity as hex} from 'ethers';
import {performance} from 'node:perf_hooks';
import {waitUntil,nextStart,START_GAP_MS,ROUND_MS,FIXED_WAIT_MS} from './cadence.mjs';
import {iface,must} from '../plan.mjs';
import {hosts,names,body,header,selectAnchor,confirmAnchor,inspectRound,lineage,simulatedCall,inBudget} from './policy.mjs';

const allowed=new Set(['eth_chainId','eth_getBlockByNumber','eth_getTransactionCount','eth_getCode',
  'eth_getBalance','eth_call','eth_estimateGas','eth_gasPrice','eth_getLogs']);
const block=tag=>['eth_getBlockByNumber',tag,false];
const count=(p,tag)=>['eth_getTransactionCount',p.r.nct,tag];
const pool=new https.Agent({keepAlive:true,maxSockets:3});
async function read(name,items,log,signal){
  must(Object.hasOwn(hosts,name)&&items.length>0 && items.every(([m])=>allowed.has(m)),'read-only methods');
  const offset=log.reduce((n,g)=>n+g.requests.length,0);
  const requests=items.map(([method,...params],i)=>({id:offset+i+1,jsonrpc:'2.0',method,params}));
  const row={requests,startMs:Date.now()};log.push(row);
  const values=await new Promise((resolve,reject)=>{
    const req=https.request({hostname:hosts[name],port:443,path:'/',method:'POST',signal,agent:pool,
      rejectUnauthorized:true,headers:{'Content-Type':'application/json',Accept:'application/json'}},res=>{
      row.http=res.statusCode;
      if(res.statusCode===429)row.retryAfter=res.headers['retry-after']??null;
      const chunks=[];let size=0;
      res.on('error',reject);
      res.on('data',c=>{size+=c.length;if(size>1600000)res.destroy(Error('response too large'));else chunks.push(c)});
      res.on('end',()=>{
        try{
          const text=Buffer.concat(chunks).toString('utf8');
          try{row.responses=JSON.parse(text)}catch{row.responses=text.slice(0,400)}
          must(row.http===200,name+' HTTP '+row.http+' at request '+requests[0].id);
          const ans=Array.isArray(row.responses)?row.responses:[row.responses];
          must(ans.length===requests.length,name+' RPC count');
          resolve(requests.map(q=>{
            const found=ans.filter(x=>x?.id===q.id);
            must(found.length===1&&found[0].jsonrpc==='2.0'&&found[0].result!=null&&
              !('error' in found[0]),name+' missing or failed RPC '+q.method+' #'+q.id);
            return found[0].result;
          }));
        }catch(e){reject(e)}
      });
    });
    req.on('error',reject);
    req.setTimeout(6000,()=>req.destroy(Error('RPC timeout')));
    req.end(JSON.stringify(requests.length===1?requests[0]:requests));
  }).finally(()=>{row.endMs=Date.now()});
  return values;
}
function empty(){return Object.fromEntries(names.map(n=>[n,[]]))}
// One pacing clock spans discovery, both full rounds, ancestry and both seals.
// Each provider is serial within a phase. No retry or catch-up burst.
async function parallel(logs,ctx,task){
  const results=await Promise.all(names.map(async name=>{
    const ask=async(...items)=>{
      if(name==='tenderly')await waitUntil(ctx.nextTenderly??0,ctx);
      const now=performance.now();
      must(now<ctx.roundUntil&&ctx.time()<ctx.readUntil,'read window closed');
      if(name==='tenderly')ctx.nextTenderly=nextStart(now,items);
      return read(name,items,logs[name],ctx.signal);
    };
    return task(name,ask);
  }));
  must(performance.now()<ctx.roundUntil&&ctx.time()<ctx.readUntil,'read window closed');
  return results;
}
async function all(logs,ctx,task){
  const results=await parallel(logs,ctx,task);
  must(results.every(v=>same(v,results[0])),'provider disagreement');
  return results[0];
}
export async function full(ctx,label){
  const {p,f}=ctx;
  if(label!=='first'){
    must(label==='second'&&Number.isFinite(ctx.firstTick),'missing preview');
    // Delay only the scheduled B round, never a failed request. Session time keeps running.
    await waitUntil(ctx.firstTick+START_GAP_MS,ctx);
    const left=ctx.raw.first.start+START_GAP_MS-ctx.time();
    if(left>0)await waitUntil(performance.now()+left,ctx);
    must(ctx.time()-ctx.raw.first.start>=START_GAP_MS,'premature second round');
  }
  ctx.roundUntil=performance.now()+ROUND_MS;
  const r={start:ctx.time(),logs:empty()};ctx.readUntil=r.start+ROUND_MS;
  if(label==='first')ctx.firstTick=performance.now();
  ctx.raw[label]=r;
  const tips=await parallel(r.logs,ctx,async(name,ask)=>{
    const [chain,h]=await ask(['eth_chainId'],block('latest'));
    must(chain==='0xaa36a7'&&header(h).number>12405122,'wrong chain or old height');
    return header(h);
  });
  const plan=selectAnchor(tips,ctx.time()),tag=hex(plan.number);
  inBudget(plan.highest,f);
  if(plan.observedParent)inBudget(plan.observedParent,f);
  // No discovery value can substitute for a direct fixed-block response.
  const wallDue=ctx.time()+FIXED_WAIT_MS;
  await waitUntil(performance.now()+FIXED_WAIT_MS,ctx);
  // A small wall/monotonic skew must not make the recorded delay one millisecond short.
  const remaining=wallDue-ctx.time();
  if(remaining>0)await waitUntil(performance.now()+remaining,ctx);
  must(ctx.time()>=wallDue,'premature fixed read');
  await all(r.logs,ctx,async(name,ask)=>{
    const [fixed,nonce]=await ask(block(tag),count(p,tag));
    must(nonce==='0x9',name+' anchor nonce');
    return confirmAnchor(plan,fixed,ctx.time(),f);
  });
  const rest=body(p,f,tag,9);
  await all(r.logs,ctx,async(name,ask)=>{
    if(name==='nodies')await sleep(800,undefined,{signal:ctx.signal});
    const width={publicnode:10,nodies:3,tenderly:1}[name];
    const wire=name==='tenderly'?groupedBody(p,tag,rest):rest;
    for(let i=0;i<wire.length;i+=width)await ask(...wire.slice(i,i+width));
  });
  r.end=ctx.time();
  return inspectRound(p,f,r);
}
// Bridge two full checks and the fresh tip. Reject activity even when balances revert.
// setPaused emits no log: the issuer is an EOA and any such action consumes a nonce.
export async function bridge(ctx,a,b){
  const {p,f}=ctx, logs=ctx.raw.continuity=empty();
  // The final tip must still be unanimous and current. Never substitute its parent.
  const end=await all(logs,ctx,async(name,ask)=>{
    const [tip]=await ask(block('latest')),h=header(tip);
    must(h.number>=b.highest.number&&h.number-a.anchor.number<=10,'tip outside interval');
    must(h.timestamp*1000<=ctx.time()&&ctx.time()-h.timestamp*1000<=120000,'tip time');
    inBudget(h,f);
    return h;
  });
  // Older ancestry reads can occupy the delay. Only the newest fixed lookup must wait.
  const tipDue=performance.now()+FIXED_WAIT_MS;
  const path=await all(logs,ctx,async(name,ask)=>{
    const headers=[];
    for(let i=a.anchor.number;i<=end.number;i++){
      if(i===end.number)await waitUntil(tipDue,ctx);
      const [h]=await ask(block(hex(i)));headers.push(header(h));
    }
    must(end.timestamp*1000<=ctx.time()&&ctx.time()-end.timestamp*1000<=120000,'tip time');
    const [events]=await ask(['eth_getLogs',{address:p.target,fromBlock:hex(a.anchor.number),toBlock:hex(end.number)}]);
    lineage(a.anchor,end,headers,events,f);
    for(const seen of [a.highest,b.anchor,b.highest]){
      must(same(headers[seen.number-a.anchor.number],seen),'observed block reorg');
    }
    must(ctx.time()-a.anchor.timestamp*1000<=120000,'first anchor expired');
    // Compare every header across the three sources, including intermediate fees and times.
    return headers;
  });
  return path.at(-1);
}
// A short final observation after the long reads, repeated after a human response.
// It cannot advance the decision to a different tip, even if every balance matches.
export async function seal(ctx,b,tip,label){
  const {p,f}=ctx,logs=ctx.raw[label]=empty(),n=b.invariants;
  must(['beforeDecision','afterDecision'].includes(label),'unknown seal');
  const tag=hex(tip.number),tx=simulatedCall(p,f,n.nonce);
  // All three must enter on the committed tip. The trailing read is a separate
  // request after the slowest provider has completed all account and call checks.
  await all(logs,ctx,async(name,ask)=>{
    const [chain,h]=await ask(['eth_chainId'],block('latest'));
    must(chain==='0xaa36a7' && same(header(h),tip),'changed opening tip or chain');
    inBudget(tip,f);
    return tip;
  });
  await all(logs,ctx,async(name,ask)=>{
    const checks=[block(hex(b.anchor.number)),count(p,tag),count(p,'pending'),
      ['eth_getBalance',p.r.nct,tag],['eth_getCode',p.r.nct,tag],['eth_getCode',p.r.alice,tag],
      ['eth_call',tx,'latest'],['eth_call',tx,'pending'],
      ['eth_call',{to:p.target,data:iface.encodeFunctionData('cumulative')},'pending']];
    const got=[];
    for(let i=0;i<checks.length;i+=2)got.push(...await ask(...checks.slice(i,i+2)));
    const [anchor,x,y,balance,issuerCode,recipientCode,latest,pending,control]=got;
    must(same(header(anchor),b.anchor),'second anchor changed');
    must(x===hex(n.nonce)&&x===y && balance===hex(BigInt(n.balanceWei)) &&
      BigInt(balance)>=BigInt(f.maxCostWei) && issuerCode==='0x'&&recipientCode==='0x','account drift');
    must(latest==='0x' && pending==='0x' && control===iface.encodeFunctionResult('cumulative',[0]),'pending check');
    return true;
  });
  return all(logs,ctx,async(name,ask)=>{
    const [last]=await ask(block('latest'));
    must(same(header(last),tip),'changed closing tip');
    const now=ctx.time();
    must(tip.timestamp*1000<=now&&now-tip.timestamp*1000<120000,'expired tip');
    inBudget(tip,f);
    return tip;
  });
}
