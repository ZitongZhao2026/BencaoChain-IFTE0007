import {ZeroHash,keccak256} from 'ethers';
import {isDeepStrictEqual as same} from 'node:util';
import {iface,b,a,ends,sec,must} from './plan.mjs';
export function queries(p){
  const q=['issuer','verifier','schedule','tradeEnd','cancelEnd','bookEnd','deliveryEnd','validUntil','proof',
    'liveLimit','paused','cumulative','escrow','burned','nextLot','nextBooking','BASE','REWARD'].map(f=>[f,f,[]]);
  q.push(['requestUsed','used',[p.request]]);
  b.holderOrder.forEach((key,i)=>{
    const addr=p.r[key];
    for(const f of ['eligible','award','cash'])q.push([key+'.'+f,f,[addr]]);
    for(const k of [101,102])for(const f of ['balanceOf','locked'])q.push([key+'.'+f+'.'+k,f,[addr,k]]);
    for(const f of ['capacity','bonds','reserved','delivered','paid','pendingRelease'])q.push([a.centres[i]+'.'+f,f,[i]]);
  });
  return q;
}
export async function snapshot(p,fetchCode,call){
  const code=await fetchCode();
  if(code==='0x')return null;
  must(keccak256(code)===p.runtimeHash,'runtime');
  const state={runtimeHash:p.runtimeHash};
  for(const [k,f,args] of queries(p)){
    const data=iface.encodeFunctionData(f,args);
    const raw=await call(data);
    const values=Array.from(iface.decodeFunctionResult(f,raw),v=>{
      if(typeof v!=='bigint')return v;
      must(Number.isSafeInteger(Number(v)),'unsafe counter');return Number(v);
    });
    state[k]=values.length===1?values[0]:values;
  }
  return state;
}
export function expected(p,stage){
  const backed=stage!=='deploy',mint=stage==='issue';
  const s={runtimeHash:p.runtimeHash,issuer:p.r.nct,verifier:p.r.verifier,schedule:p.schedule,tradeEnd:ends[0],cancelEnd:ends[1],
    bookEnd:ends[2],deliveryEnd:ends[3],validUntil:backed?sec(a.expires):0,proof:backed?p.proof:ZeroHash,
    liveLimit:backed?75:0,paused:false,cumulative:mint?20:0,escrow:backed?30000:0,burned:0,nextLot:0,nextBooking:0,
    BASE:101,REWARD:102,requestUsed:mint};
  b.holderOrder.forEach((k,i)=>{
    const got=mint&&k==='alice';
    s[k+'.eligible']=true;s[k+'.award']=[...b.awards[i],got];s[k+'.cash']=k==='bob'?10000:0;
    for(const [j,n] of b.ids.entries()){
      s[k+'.balanceOf.'+n]=got?b.awards[i][j]:0;s[k+'.locked.'+n]=0;
    }
    for(const f of ['capacity','bonds','reserved','delivered','paid','pendingRelease'])
      s[a.centres[i]+'.'+f]=backed&&f==='capacity'?25:backed&&f==='bonds'?5000:0;
  });
  return s;
}
export function compare(p,stage,s){
  const want=expected(p,stage);
  for(const [k,v] of Object.entries(want))must(same(s?.[k],v),'state '+k);
  must(same(want,s),'unexpected state');
}
