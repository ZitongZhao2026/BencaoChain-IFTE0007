// Read-only RPC program. No transport here. Fixed requests, never trust caller summaries.
import {isDeepStrictEqual as same} from 'node:util';
import {keccak256,isHexString,ZeroHash,toQuantity} from 'ethers';
import {read,sha,iface,must,plan} from '../plan.mjs';
import {queries,expected,compare} from '../states.mjs';
export const names=Object.freeze(['publicnode','drpc','tenderly']);
const root='phase6-alice-review-20261223T2202Z/';
const pins=['13652eb6408cfc8dcf0b31137b458c7e20767a15f8f03ef9acadd862ea2befb1',
 '44256bb466fa9f66e9893a5a96fce88284a3e455dfd55a81b0097a339f267584',
 '754594abd3a46b22712032f2b637cfc72802ba3f6c474e9e72497e85399bf1b8'];
export function publicPlan(){
  const p=plan(read('verified-roles/2026-12-20/roles.json'),read('deploy-20261220-2340/receipt-a5465443/verified.json').nonceBefore);
  must(sha(root+'proposal.json')==='86e6aab5e9e10f53251db7dda03ab02b9e7499812058c56c671dc3293e4503c1' &&
    p.calls.issue.digest===read(root+'proposal.json').callDigest,'anchor proposal');
  return p;
}
export function archive(){
  return names.map((name,i)=>{
    const f=root+'rpc-20261223T220219Z/'+name+'.json';
    must(sha(f)===pins[i],'archive hash '+name);
    return read(f).log;
  });
}
const q=s=>{must(typeof s==='string'&&/^0x(0|[1-9a-f][0-9a-f]*)$/.test(s),'quantity');return BigInt(s)};
const num=s=>{const n=Number(q(s));must(Number.isSafeInteger(n),'counter');return n};
function header(h){
  must(h && isHexString(h.hash,32)&&h.hash!==ZeroHash,'header');
  return {number:num(h.number),hash:h.hash,timestamp:num(h.timestamp),baseFeePerGas:String(q(h.baseFeePerGas))};
}
const head=[['eth_chainId'],['eth_getBlockByNumber','latest',false]];
function program(p,tag,gas,legacyKeys,fees,nonce){
  const who=p.r.nct,to=p.target,tx={from:who,to,data:p.calls.issue.data,value:'0x0'};
  const limited={...tx,gas:toQuantity(gas)};
  if(!legacyKeys)Object.assign(limited,{nonce:toQuantity(nonce),maxFeePerGas:toQuantity(BigInt(fees.maxFeePerGas)),
    maxPriorityFeePerGas:toQuantity(BigInt(fees.maxPriorityFeePerGas))});
  const list=queries(p),rows=legacyKeys?legacyKeys.map(key=>list.find(v=>v[0]===key)):list;
  const calls=[...head,['eth_getBlockByNumber',tag,false],['eth_getTransactionCount',who,tag],
    ...[to,who,p.r.alice].map(a=>['eth_getCode',a,tag]),['eth_getBalance',who,tag],
    ['eth_estimateGas',tx,tag],['eth_gasPrice'],...[tag,'latest','pending'].map(t=>['eth_call',limited,t]),
    ['eth_call',{to,data:iface.encodeFunctionData('cumulative')},'pending'],
    ...rows.map(([,fn,args])=>['eth_call',{to,data:iface.encodeFunctionData(fn,args)},tag]),
    ...['latest','pending'].map(t=>['eth_getTransactionCount',who,t]),['eth_getBlockByNumber',tag,false]];
  return {rows,calls};
}
export const rpc=(items,offset=0)=>items.map(([method,...params],i)=>({id:offset+i+1,jsonrpc:'2.0',method,params}));
function unpack(log,legacy){
  const data=[];
  for(const g of log){
    const ans=Array.isArray(g.responses)?g.responses:[g.responses];
    must(ans.length===g.requests.length&&ans.length>0,'response count');
    for(const r of g.requests){
      must(r.id===data.length+1&&r.jsonrpc==='2.0','request id');
      const found=ans.filter(a=>a.id===r.id);
      must(found.length===1&&found[0].jsonrpc==='2.0','response id');
      const a=found[0];
      if(legacy && [13,14].includes(r.id) && a.error?.code===19 && !('result' in a)){
        data.push([r,null]);continue;
      }
      must(String(g.http)==='200' && !('error' in a) && a.result!=null,'RPC unavailable');
      data.push([r,a.result]);
    }
  }
  return data;
}
function decode(p,provider,log,gas,at,legacyKeys,fees){
  const legacy=!!legacyKeys;
  const pairs=unpack(log,legacy&&provider==='drpc');
  const res=pairs.map(x=>x[1]),h=header(res[2]),top=header(res[1]),tag=toQuantity(h.number);
  const {calls,rows}=program(p,tag,gas,legacyKeys,fees,num(res[3]));
  must(same(pairs.map(x=>x[0]),rpc(calls)),'request mismatch');
  must(num(res[0])===p.chainId,'chain');
  must(top.number>=h.number && (top.number!==h.number || same(top,h)) && same(header(res.at(-1)),h),'reorg');
  if(!legacy)must(same(top,h),'head drift');
  must(keccak256(res[4])===p.runtimeHash && res[5]==='0x' && res[6]==='0x','code');
  must(res[3]===res.at(-3)&&res[3]===res.at(-2),'nonce');
  must(q(res[9])>0n && q(res[9])>=BigInt(h.baseFeePerGas),'quote');
  must(res[10]==='0x'&&res[11]==='0x','simulation');
  const uncertain=legacy && res[12]===null && res[13]===null;
  must(uncertain || res[12]==='0x' && res[13]===iface.encodeFunctionResult('cumulative',[0]),'pending');
  const state={runtimeHash:keccak256(res[4])},want=expected(p,'attest');
  for(const [i,[k,f]] of rows.entries()){
    const raw=res[i+14];let vs;
    try{vs=Array.from(iface.decodeFunctionResult(f,raw))}catch{throw Error('noncanonical '+k)}
    must(iface.encodeFunctionResult(f,vs)===raw,'noncanonical '+k);
    const values=vs.map(v=>typeof v==='bigint'?Number(v):v);
    state[k]=values.length===1?values[0]:values;
    must(same(state[k],want[k]),'state '+k);
  }
  if(!legacy)compare(p,'attest',state);
  return {provider,chainId:p.chainId,...h,observedAt:at,state,fixed:'pass',latest:'pass',
    pending:uncertain?'unconfirmed code 19':'pass',nonce:num(res[3]),pendingNonce:num(res.at(-2)),
    balanceWei:String(q(res[7])),estimate:num(res[8]),callDigest:p.calls.issue.digest};
}
function agree(nodes){
  const stable=({provider,observedAt,pending,...v})=>v;
  must(nodes.every(n=>same(stable(n),stable(nodes[0]))),'provider conflict');
  return nodes;
}
export function history(){
  const p=publicPlan(),raw=archive(),keys=Object.keys(read(root+'verified.json').reads);
  must(keys.length===28 && new Set(keys).size===28,'legacy keys');
  const nodes=agree(raw.map((log,i)=>decode(p,names[i],log,737070,Math.floor(Date.parse(log.at(-1).utc)/1000),keys)));
  must(nodes[1].pending==='unconfirmed code 19','historical pending');
  return {nodes,missing:queries(p).map(r=>r[0]).filter(k=>!keys.includes(k))};
}
// The only source of requests is program(). No arbitrary method or endpoint from an input file.
export async function collect(p,fees,exchange,clock){
  const gas=fees.gasLimit;
  const start=clock();
  const evidence=await Promise.all(names.map(async(provider,i)=>{
    const log=[];
    async function batch(requests){
      const answer=await exchange(provider,structuredClone(requests));
      log.push({requests,http:answer.http,responses:structuredClone(answer.responses)});
    }
    const width=[10,3,1][i];
    await batch(rpc(head));
    const first=unpack(log,false);
    must(num(first[0][1])===p.chainId,'chain');
    const tag=toQuantity(header(first[1][1]).number);
    await batch(rpc([['eth_getBlockByNumber',tag,false],['eth_getTransactionCount',p.r.nct,tag]],2));
    const nonce=num(unpack(log,false)[3][1]);
    const requests=rpc(program(p,tag,gas,null,fees,nonce).calls);
    for(let j=4;j<requests.length;j+=width)await batch(requests.slice(j,j+width));
    const at=clock(),node=decode(p,provider,log,gas,start,null,fees);
    must(at>=start && at-start<=30 && node.timestamp<=start && at-node.timestamp<=120,'collection time');
    return {log,node};
  }));
  return {nodes:agree(evidence.map(e=>e.node)),raw:evidence.map(e=>e.log)};
}

export {decode,agree};
