// Dormant. No listener is started by imports, tests, preparation or preflight.
import fs from 'node:fs';
import http from 'node:http';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {isHexString,keccak256} from 'ethers';
import {roles,sha,proof,batch} from './prepare.mjs';
import {d,initial,restore,doubleCheck,connectReaders,stageRound,propose} from './stages.mjs';
import {steps,providers,beforeWallet} from './policy.mjs';
import {auditAll,validatePair} from './audit.mjs';
import {restoreBacking} from './receipts-input.mjs';
import {rpcCall} from './reads.mjs';
const root=new URL('.',import.meta.url),dir=new URL('private-session/',root);
const read=f=>fs.readFileSync(new URL(f,root));
const save=(name,x)=>fs.writeFileSync(new URL(name+'.json',dir),JSON.stringify(x,null,2)+'\n',{flag:'wx',mode:0o600});
const load=name=>JSON.parse(fs.readFileSync(new URL(name+'.json',dir)));
const exists=name=>fs.existsSync(new URL(name+'.json',dir));
const signer=()=>roles.nct;
export function ticket(ctx,stage){
 const p=stage.proposal;
 assert.deepEqual(p,propose(ctx,stage.anchor,p.nonce));
 return {batch:batch.id,proof,gate:d.g,token:d.t,adapter:d.a,adapterHash:d.adapterHash,gateCodeHash:d.gateCodeHash,tokenCodeHash:d.tokenCodeHash,
  recipient:roles.alice,base:12,reward:8,method:['constructor','approveAlice','executeAlice'][ctx.completed.length],
  previous:ctx.completed.at(-1)?.transactionHash??null,calldataHash:keccak256(p.data),
  p,tx:rpcCall(p),tag:stage.head,view:stage.view,anchor:stage.anchor};
}
export function release(ctx,selected,decision,pair,logs,wallet,now,locked){
 const {first,reviewHash,...second}=pair;
 const p=second.proposal;
 assert.deepEqual(selected.p,ticket(ctx,first).p);
 assert.deepEqual(first.proposal,p);
 assert.equal(decision.digest,p.unsignedHash);assert.equal(decision.intent,p.intent);
 assert.equal(wallet.account,p.from);assert.equal(wallet.block,second.head.hash);assert.equal(wallet.balance,second.balance);
 const review={chainId:wallet.chainId,accounts:[wallet.account],pending:wallet.pending,latest:wallet.latest,balance:wallet.balance,
  checkedAt:second.checkedAt,now,decidedAt:decision.at,providers,reviewHash,decision:decision.action,
  approvedDigest:decision.digest,boundReview:wallet.boundReview,alreadyHandedOff:locked};
 const pin={step:p.step,proposal:p,review,anchor:second.anchor};
 const machine={first,second,logs};
 validatePair(machine,pin);beforeWallet(p,propose(ctx,second.anchor,p.nonce),review);
 return {pin,machine};
}
async function main(){
 const [mode,step,arg,...extra]=process.argv.slice(2),index=steps.indexOf(step);
 assert(index>=0&&!extra.length&&['--identity-only','--human-review','--audit-hash','--prepare-only'].includes(mode));
 assert(['--audit-hash','--human-review'].includes(mode)?isHexString(arg,32):!arg);
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const signed=restoreBacking();
 const ctx=await restore(steps.slice(0,index).map(k=>load(k+'-confirmed')),signed);
 const owner=signer(index),lock=step+'-handoff',result=step+'-wallet';
 if(mode==='--audit-hash'){
  const {pin,machine}=load(lock);
  if(exists(result)){const r=load(result);assert(r.status!=='REJECTED');if(r.hash)assert.equal(r.hash,arg)}
  pin.hash=arg;validatePair(machine,pin);
  const logs={};
  try{
   const record=await auditAll(connectReaders(logs),ctx,pin);
   save(step+'-confirmed',{pin,machine,logs,record});console.log(record);
  }catch(e){save(step+'-audit-stop-'+Date.now(),{hash:arg,logs,error:e.message.slice(0,200)});throw e}
  return;
 }
 assert(!exists(lock)&&!exists(step+'-confirmed'),'already handed off or confirmed. Read-only reconciliation only');
 if(mode==='--prepare-only'){
  const logs={};
  try{
   const stage=await stageRound(ctx,connectReaders(logs)),t=ticket(ctx,stage);
   save('prepared-'+step+'-'+t.p.unsignedHash+'-'+stage.started,{stage,t,logs,approval:false});
   save('review-'+t.p.unsignedHash+'-'+stage.started,{proposal:t.p,anchor:t.anchor,approval:false});
   console.log({step,owner,anchor:t.anchor,until:t.p.until,digest:t.p.unsignedHash,gasLimit:t.p.gasLimit,maximumWei:t.p.maximumWei,actualEstimates:stage.checks.map(c=>c.gas)});
  }catch(e){save('prepare-stopped-'+Date.now(),{step,logs});throw e}
  return;
 }
 const identity=mode==='--identity-only',id=randomBytes(24).toString('hex'),port=18769;
 const host='127.0.0.1:'+port,origin='http://'+host,local='session-'+Date.now();
 const library=read('../node_modules/ethers/dist/ethers.umd.min.js');
 assert.equal(sha(library),'fcfd9597005606eabed524ed9f97df69dbc5cac461119a9bb8a4c6b280cfa3f1');
 let pre;
 if(!identity){
  const names=fs.readdirSync(dir).filter(x=>x.startsWith('review-'+arg+'-')&&x.endsWith('.json')).sort();
  assert(names.length>0);pre=load(names.at(-1).slice(0,-5));
  assert.equal(pre.proposal.step,step);assert.equal(pre.proposal.unsignedHash,arg);
  assert.deepEqual(pre.proposal,propose(ctx,pre.anchor,pre.proposal.nonce));
  assert(Date.now()/1000<pre.proposal.until-300);
 }
 let state='start',seed,logs={},pair,decision,selected;
 const server=http.createServer(async(req,res)=>{
  const send=(code,data,type='application/json')=>{
   res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'",
    'X-Content-Type-Options':'nosniff','Cross-Origin-Opener-Policy':'same-origin'});
   res.end(type==='application/json'?JSON.stringify(data):data);
  };
  if(req.headers.host!==host||req.socket.remoteAddress!=='127.0.0.1')return send(403,{});
  if(req.method==='GET'){
   if(req.url==='/')return send(200,read('operator.html').toString().replace('__SESSION__',id),'text/html');
   if(req.url==='/ethers.js')return send(200,library,'application/javascript');
   if(req.url==='/operator.js')return send(200,read('operator.js'),'application/javascript');
   if(req.url==='/operator.css')return send(200,read('operator.css'),'text/css');
   return send(404,{});
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-review']!==id||req.headers['content-type']!=='application/json')return send(403,{});
  try{
   let raw='';for await(const chunk of req){raw+=chunk;assert(raw.length<=4096)}
   const x=JSON.parse(raw);
   if(req.url==='/info')return send(200,{owner,identity,step,batch:batch.id,
     summary:identity?'仅检查 Sepolia 与指定公开账户。':[
      ['创建审批、核验、代币合约并登记已签担保，不发行','批准 Alice 发行，本次不发行，入块后 30 分钟有效','执行已批准的 Alice 发行'][index],
      '独立模拟批次，交易金额 0 ETH。审批合约 '+d.g,'代币合约 '+d.t,
      '唯一发行对象 '+roles.alice+'，12 Base 和 8 Reward。',
      '模拟容量 4 × 25 小时，保证金 4 × £50，托管 £300，累计上限 75。',
      '本次最高费用 '+['0.09828462','0.003','0.003'][index]+' Sepolia ETH。',
      '批次发行截止 2027-01-05 12:00 UTC。可不限时阅读说明。获取精确交易后，批准与执行各自受区块有效期约束。'
     ].join('\n')});
   if(req.url==='/account'&&state==='start'){
    assert(x.account===owner&&x.chainId===11155111);
    save(local+'-account',{owner,network:11155111,at:Date.now(),identity});state=identity?'closed':'ready';
    return send(200,{identity});
   }
   if(identity)return send(403,{});
   if(req.url==='/draft'&&state==='ready'){
    state='checking';const evidence={};
    try{seed=await stageRound(ctx,connectReaders(evidence),index?pre:null)}finally{save(local+'-draft-reads',evidence)}
    selected=ticket(ctx,seed);assert.equal(selected.p.unsignedHash,arg);state='review';return send(200,selected);
   }
   if(req.url==='/decision'&&state==='review'){
    state='checking';
    assert.equal(x.action,'PERSONALLY_APPROVE_EXACT_CALL');assert.equal(x.digest,selected.p.unsignedHash);assert.equal(x.intent,d.intent);
    decision={action:x.action,digest:x.digest,intent:x.intent,at:Date.now()};
    save(local+'-conditional',{decision,selected,scope:'User input, conditional on fresh state and personal confirmation. This log does not establish human identity.'});
    try{pair=await doubleCheck(ctx,logs,index===0?null:{anchor:seed.anchor,proposal:seed.proposal})}finally{save(local+'-checks',logs)}
    state='checked';return send(200,{...ticket(ctx,pair),boundReview:pair.reviewHash,checkedAt:pair.checkedAt});
   }
   if(req.url==='/release'&&state==='checked'){
    state='locking';const record=release(ctx,selected,decision,pair,logs,x,Date.now(),exists(lock));
    assert.deepEqual(selected.p,record.pin.proposal);
    save(lock,record);state='released';
    return send(200,{digest:record.pin.proposal.unsignedHash,now:record.pin.review.now});
   }
   if(req.url==='/result'&&state==='released'){
    assert(['HASH','REJECTED','UNKNOWN'].includes(x.status));
    assert(x.status==='HASH'?isHexString(x.hash,32):x.hash===null);
    save(result,{status:x.status,hash:x.hash,at:Date.now()});state='closed';return send(200,{saved:true});
   }
   return send(409,{});
  }catch(e){state='stopped';console.error(String(e.message).slice(0,160));return send(409,{stopped:true})}
 });
 server.listen(port,'127.0.0.1',()=>console.log(mode,step,origin));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main();
