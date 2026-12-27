// No wallet APIs. Public methods form a closed allowlist. No automatic transaction retries.
import https from 'node:https';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {toQuantity as hex} from 'ethers';
export const hosts={publicnode:'ethereum-sepolia-rpc.publicnode.com',nodies:'ethereum-sepolia-public.nodies.app',tenderly:'sepolia.gateway.tenderly.co'};
const allowed=new Set(['eth_chainId','eth_getBlockByNumber','eth_getBlockByHash','eth_getCode','eth_getBalance','eth_getTransactionCount','eth_getTransactionByHash','eth_getTransactionReceipt','eth_gasPrice','eth_estimateGas','eth_call','eth_getLogs']);
export function reader(name,log){
 const hostname=hosts[name];assert(Object.hasOwn(hosts,name));let id=0,next=0;
 return async(method,...params)=>{
  assert(allowed.has(method));
  for(let attempt=0;;attempt++){
   await wait(Math.max(0,next-Date.now()));
   const request={jsonrpc:'2.0',id:++id,method,params};
   const row={request,at:Date.now()};log.push(row);
   next=Date.now()+(name==='tenderly'?330:125);
   try{
    const body=JSON.stringify(request);
    const raw=await new Promise((resolve,reject)=>{
     const req=https.request({hostname,port:443,path:'/',method:'POST',rejectUnauthorized:true,signal:AbortSignal.timeout(12500),
      headers:{'content-type':'application/json','accept':'application/json','content-length':Buffer.byteLength(body)}},res=>{
       row.status=res.statusCode;const chunks=[];let n=0;
       res.on('data',buf=>{n+=buf.length;if(n>3000000)res.destroy(Error('excessive response'));else chunks.push(buf)});
       res.on('error',reject);res.on('end',()=>resolve(Buffer.concat(chunks).toString()));
      });
     req.on('error',reject);req.end(body);
    });
    try{row.response=JSON.parse(raw)}catch{row.response=raw.slice(0,160)}
    const x=row.response;
    if(row.status!==200||x.error||x.result==null)throw Error(name+' '+method+' '+row.status+' '+JSON.stringify(x.error??x.result??'empty').slice(0,200));
    assert(x.id===request.id&&x.jsonrpc==='2.0');return x.result;
   }catch(e){
    row.error=e.message;
    if(attempt||!(row.status===429||[502,503,504].includes(row.status)||['ECONNRESET','ETIMEDOUT','ABORT_ERR','EAI_AGAIN'].includes(e.code)||row.response?.error?.code===-32005))throw e;
    await wait(2500);
   }finally{row.end=Date.now()}
  }
 };
}
export function agree(rows){
 assert(rows.length===3);for(const r of rows.slice(1))assert.deepEqual(r,rows[0],'three-provider disagreement');return rows[0]
}
export const num=x=>{const n=Number(x);assert(Number.isSafeInteger(n)&&n>=0&&hex(n)===x);return n};
export function header(h){
 assert(/^0x[0-9a-f]{64}$/.test(h.hash)&&/^0x[0-9a-f]{64}$/.test(h.parentHash));
 return {number:num(h.number),hash:h.hash,parentHash:h.parentHash,time:num(h.timestamp),gasLimit:num(h.gasLimit),baseFee:num(h.baseFeePerGas)};
}
export async function common(readers){
 const tips=await Promise.all(readers.map(async r=>{assert.equal(await r('eth_chainId'),hex(11155111));return header(await r('eth_getBlockByNumber','latest',false))}));
 const hi=tips.reduce((a,b)=>a.number>b.number?a:b);
 for(const x of tips)assert(x.number===hi.number?x.hash===hi.hash:x.number===hi.number-1&&x.hash===hi.parentHash,'unlinked heads');
 const anchor=agree(await Promise.all(readers.map(async r=>header(await r('eth_getBlockByHash',hi.parentHash,false)))));
 assert(anchor.number===hi.number-1&&anchor.hash===hi.parentHash&&anchor.time<hi.time);
 assert(hi.time*1000<=Date.now()+1000&&Date.now()-anchor.time*1000<120000,'old block');
 return anchor;
}
export const code=(r,a,t)=>r('eth_getCode',a,t);
export async function identity(r,a,tag){
 const counts=[],balances=[];
 for(const t of [tag,'latest','pending']){
  assert.equal(await code(r,a,t),'0x','unexpected role/target code');
  counts.push(num(await r('eth_getTransactionCount',a,t)));
  balances.push(BigInt(await r('eth_getBalance',a,t)).toString());
 }
 assert(new Set(counts).size===1&&new Set(balances).size===1,'changed nonce or balance');
 return {nonce:counts[0],balance:balances[0]};
}
export function rpcCall(p){
 return {from:p.from,...(p.to?{to:p.to}:{}),data:p.data,value:'0x0',gas:hex(p.gasLimit),maxFeePerGas:hex(p.maxFeePerGas),maxPriorityFeePerGas:hex(p.maxPriorityFeePerGas)};
}
