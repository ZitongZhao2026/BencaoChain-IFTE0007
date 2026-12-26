// Candidate review boundary. Importing this module makes no network requests.
// There is deliberately no wallet, transaction handoff, broadcast, or release method.
import fs from 'node:fs';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {must} from '../plan.mjs';
import {isDeepStrictEqual as same} from 'node:util';
import {ROUND_MS} from './cadence.mjs';
import {full,bridge,seal} from './reader.mjs';
import {checkSource,compareRounds,costs,deadline,diagnosticFees} from './policy.mjs';
import {describe,challenge,authenticate,digest} from './decision.mjs';

const base=fileURLToPath(new URL('.',import.meta.url));
const copy=structuredClone;
// Use the original candidate session guard, not a second raceable slot.
const active=fileURLToPath(new URL('../phase7-alice-review-v3/active-review',import.meta.url));
function checkSession(session){
  const st=fs.lstatSync(active);
  must(st.isDirectory()&&st.uid===process.getuid()&&!(st.mode&0o077)&&
    fs.readFileSync(active+'/session','utf8')===session,'stale or uncertain session');
}
let current;
export function status(){
  const p=checkSource(Date.now());
  return {chainId:p.chainId,target:p.target,request:p.request,callDigest:p.calls.issue.digest,
    status:'HELD_AFTER_CANCELLATION',executionAuthorized:false,localReviewOpen:fs.existsSync(active)};
}
// Preserve separate raw records. Neither file names nor output paths come from incoming data.
function record(dir,name,data){
  const bytes=JSON.stringify(data);
  const fd=fs.openSync(dir+'/'+name+'.json','wx',0o600);
  try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  must(fs.readFileSync(dir+'/'+name+'.json','utf8')===bytes,'archive mismatch');
  const parent=fs.openSync(dir,'r');
  try{fs.fsyncSync(parent)}finally{fs.closeSync(parent)}
}
function sessionClock(controller){
  const zero=Date.now(),baseNs=process.hrtime.bigint();
  let previous=zero;
  return ()=>{
    const wall=Date.now(),elapsed=Number(process.hrtime.bigint()-baseNs)/1e6;
    must(!controller.signal.aborted&&wall>=previous&&Math.abs(wall-zero-elapsed)<250,'cancelled or clock drift');
    must(wall<deadline&&elapsed<120000&&wall-zero<120000,'session expired');
    previous=wall;
    return wall;
  };
}
// For a later, separately authorised read-only session. No historical input can resume it.
export function openReview(fees,scope){
  must(['READ_ONLY_SEPOLIA_G1_03','INDEPENDENT_NCT_REVIEW_G1_03'].includes(scope)&&!current,'unexpected scope or busy');
  const f=copy(fees);costs(f);
  must(same(f,diagnosticFees),'unreviewed fee parameters');
  const p=checkSource(Date.now());
  const controller=new AbortController(),clock=sessionClock(controller);
  let stage='OPEN',first,second,tip,review,packet,timer,limit=Math.min(deadline,clock()+120000);
  const session='0x'+randomBytes(32).toString('hex'),dir=base+'review-'+session.slice(2);
  fs.mkdirSync(dir,{mode:0o700});
  // A crash leaves an unresolved session. Never replace or clear someone else's slot.
  fs.mkdirSync(active,{mode:0o700});
  fs.writeFileSync(active+'/session',session,{mode:0o600,flag:'wx'});
  const time=()=>{
    const now=clock();
    must(now<limit,'review window expired');
    return now;
  };
  const raw={},ctx={p,f,raw,time,signal:controller.signal};
  current=session;
  function tighten(until){
    limit=Math.min(limit,until);
    const remaining=limit-time();
    clearTimeout(timer);
    timer=setTimeout(()=>stop('timeout'),remaining);timer.unref();
  }
  try{tighten(limit)}catch(e){stop('stopped: '+e.message);throw e}
  function stop(reason='cancelled'){
    if(stage==='CLOSED')return;
    const last=stage;stage='CLOSED';controller.abort();clearTimeout(timer);current=null;
    record(dir,'terminal',{last,reason,atMs:Date.now(),session,executionAuthorized:false});
    checkSession(session);
    fs.renameSync(active,dir+'/closed-session');
  }
  function live(){
    checkSession(session);
    must(current===session&&stage!=='CLOSED'&&time()<limit,'stale or cancelled review');
    must(checkSource(time()).calls.issue.digest===p.calls.issue.digest,'input drift');
    must(time()<limit,'expired during check');
  }
  async function once(expected,next,fn){
    try{
      must(stage===expected,'unexpected phase');
      stage='BUSY';live();
      const value=await fn();
      live();stage=next;
      return copy(value);
    }catch(e){
      stop('stopped: '+e.message);
      if(!fs.existsSync(dir+'/incomplete.json'))record(dir,'incomplete',raw);
      throw e;
    }
  }
  const preview=()=>once('OPEN','PREVIEW',async()=>{
    first=await full(ctx,'first');
    tighten(Math.min(first.start,first.anchor.timestamp*1000)+120000);
    record(dir,'01-raw',raw.first);
    const result={executionAuthorized:false,phase:'PREVIEW_ONLY',session,scope,call:p.calls.issue,
      recipient:p.r.alice,base101:12,reward102:8,request:p.request,proof:p.proof,schedule:p.schedule,
      nonce:first.invariants.nonce,estimate:first.invariants.estimate,fees:f,anchor:first.anchor,
      quotesWeiPerGas:first.quotesWeiPerGas,worstCaseWei:String(costs(f)),
      expiresBefore:limit,issueBeforeMs:deadline,firstDigest:first.rawDigest};
    record(dir,'01-preview',result);
    return result;
  });
  const refresh=firstDigest=>once('PREVIEW','REVIEW',async()=>{
    must(firstDigest===first.rawDigest,'wrong preview');
    second=await full(ctx,'second');
    compareRounds(first,second);
    tighten(second.start+ROUND_MS);
    tip=await bridge(ctx,first,second);
    await seal(ctx,second,tip,'beforeDecision');
    live();
    record(dir,'02-raw',{second:raw.second,continuity:raw.continuity,beforeDecision:raw.beforeDecision});
    const evidenceHash=digest({policy:'coordinated-3.5',scope,raw});
    review=describe(p,f,session,first,second,tip,evidenceHash,time(),limit);
    tighten(review.expiresAtMs);
    record(dir,'02-review',review);
    return {review,reviewHash:digest(review),executionAuthorized:false};
  });
  // Invoke only for a new explicit human decision to request review of the displayed hash.
  // The request time is not the moment of approval. This produces no signature.
  const requestDecision=(choice,reviewHash)=>once('REVIEW','WAITING_FOR_NCT',async()=>{
    must(choice==='REQUEST_INDEPENDENT_NCT_APPROVAL'&&reviewHash===digest(review),'review declined or changed');
    packet=challenge(review,time());
    record(dir,'03-challenge',packet);
    return {packet,executionAuthorized:false};
  });
  // The original signature stays with its independent human custodian. No reusable signature is written here.
  async function verifyResponse(hash,externalSignature){
    const receivedAtMs=Date.now();
    const result=await once('WAITING_FOR_NCT','CHECKED',async()=>{
      must(hash===packet.hash,'session or challenge mismatch');
      authenticate(packet,externalSignature,receivedAtMs);
      const verifiedAtMs=time();
      const receipt={session,reviewHash:digest(review),challengeHash:hash,
        responseDigest:digest(externalSignature),receivedAtMs,verifiedAtMs,executionAuthorized:false};
      record(dir,'04-response',receipt);
      await seal(ctx,second,tip,'afterDecision');
      live();
      record(dir,'05-recheck',raw.afterDecision);
      const final={...receipt,checkedAtMs:time(),postCheckHash:digest(raw.afterDecision),
        status:'REVIEW_VERIFIED_RELEASE_DISABLED',executionAuthorized:false};
      record(dir,'06-review-only',final);
      return final;
    });
    stop('review only; no handoff permitted');
    return result;
  }
  const readOnly=scope==='READ_ONLY_SEPOLIA_G1_03';
  const diagnostic={preview,refresh,cancel:()=>stop(readOnly&&stage==='REVIEW'?
    'read-only review complete; no execution permitted':'cancelled')};
  // The diagnostic interface has no path to a typed approval request or response.
  if(readOnly)return Object.freeze(diagnostic);
  return Object.freeze({...diagnostic,requestDecision,verifyResponse});
}

