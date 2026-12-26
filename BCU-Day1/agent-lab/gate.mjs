import {isDeepStrictEqual as same} from 'node:util';
import {id,keccak256} from 'ethers';
import {actors,batch,sec,token,schedule,proof,target,intent} from '../lifecycle/lab.mjs';
import {baseline,request} from './evm.mjs';
import {read,sha} from './io.mjs';
export const clock=sec(batch.clock);
export const time=clock+60;
export const policy=read('mock-policy.json');
export const check=(ok,reason)=>{if(!ok)throw Error(reason);};
export const hash=x=>id(JSON.stringify(x));
const row=baseline.steps[0].state;
const canonicalNotice=read('../inputs/M-17.json');
export function input(session){
  const b=session.get('batch.json'),m=session.get('M-17.json');
  check(b.sha256===sha('../lifecycle/batch.json') && m.sha256===sha('../inputs/M-17.json'),'source changed');
  return {b:b.output,m:m.output,v:session.get('inspection.json').view};
}
export function review({b,m,v},holder,base,reward,now=clock){
  check(holder==='Alice' && Number.isSafeInteger(base) && Number.isSafeInteger(reward) && base>0 && reward>0,'holder or units');
  check(b?.synthetic===true && b.purpose==='ETH_CALL_ONLY' && b.batch==='G1-LAB-02','batch scope');
  check(v?.chainId===31337 && b.chainId===31337 && v.contract===target,'network or target');
  check(v.issuer===actors.NCT && v.verifier===actors.Verifier && v.issuer!==v.verifier,'roles');
  check(v.eligible===true,'eligibility');
  check(v.paused===false,'paused');
  check(v.used===false && v.award?.[2]===false,'duplicate');
  check(same(b.awards?.Alice,[base,reward]) && same(v.award,[base,reward,false]),'award split');
  check(Number.isSafeInteger(now) && now>=sec(b.asOf) && now<sec(b.proofEnd) && now<v.validUntil && now<v.bookEnd,'stale');
  check(b.bulletin==='M-17' && m?.centre==='B' && m.synthetic===true && sec(m.issuedAt)<=sec(b.asOf) &&
    sec(m.starts)<sec(m.ends) && sec(m.starts)>=sec(b.deliveryEnd),'maintenance');
  check(same(m,canonicalNotice) && same(b,batch),'untrusted evidence');
  check(v.proof===proof && v.schedule===schedule && v.validUntil===sec(b.proofEnd) &&
    ['tradeEnd','cancelEnd','bookEnd','deliveryEnd'].every(k=>v[k]===sec(b[k])),'proof or schedule');
  const qualified=b.hours.map((n,i)=>Math.min(n,Math.floor(b.bonds[i]/200)));
  const cap=Math.min(75,qualified.reduce((a,x)=>a+x,0)-Math.max(...qualified),Math.floor(b.escrow/400));
  check(v.cumulative+base+reward<=v.liveLimit && v.state.escrow>=400*(base+reward),'insufficient backing');
  check(cap===v.liveLimit && v.cumulative===v.state.cumulative && same(v.state,row),'snapshot drift');
  const args=[actors.Alice,base,reward,request,schedule,proof,1,v.validUntil];
  const data=token.encodeFunctionData('issue',args);
  const call={chainId:v.chainId,from:v.issuer,to:v.contract,value:'0',data};
  return {scope:'SIMULATION_ONLY',batch:b.batch,holder,base,reward,qualified,cap,expectedUnused:cap-base-reward,
    method:'issue',created:clock,noticeHash:hash(m),snapshotHash:hash(v),recipient:actors.Alice,
    request,schedule,proof,version:1,deadline:v.validUntil,call,digest:intent('NCT',data)};
}
export function gate(ctx,p,decision,candidate,run,now=time){
  const expected=review(ctx,'Alice',12,8,now);
  check(same(p,expected),'proposal mismatch');
  check(decision?.kind==='SIMULATED_NCT_ONLY' && decision.realExecutionAuthorized===false,'simulation only');
  check(decision.decision==='ALLOW_FIXTURE','decision denied');
  check(decision.role==='NCT' && decision.actor===actors.NCT,'approver');
  check(decision.run===run && decision.proposalHash===hash(p),'approval binding');
  check(Number.isSafeInteger(decision.simulatedAt) && Number.isSafeInteger(decision.expiresExclusive) &&
    decision.simulatedAt>=p.created && decision.simulatedAt<=now && now<decision.expiresExclusive &&
    decision.expiresExclusive<=p.deadline,'decision time');
  check(decision.approvedDigest===p.digest && same(decision,{...policy,run,proposalHash:hash(p)}),'approval content');
  check(candidate?.chainId===31337 && candidate.from===actors.NCT && candidate.to===target && candidate.value==='0','envelope');
  check(typeof candidate.data==='string' && candidate.data.slice(0,10)===token.getFunction('issue').selector,'method');
  check(same(candidate,p.call) && intent('NCT',candidate.data)===decision.approvedDigest,'calldata');
  const decoded=token.decodeFunctionData('issue',candidate.data);
  check(same(Array.from(decoded,String),[p.recipient,p.base,p.reward,p.request,p.schedule,p.proof,p.version,p.deadline].map(String)),'decoded intent');
  return {result:'ALLOW_ETH_CALL_ONLY',digest:decision.approvedDigest,dataHash:keccak256(candidate.data),at:now,
    decoded:Array.from(decoded,String),realExecutionAuthorized:false};
}
