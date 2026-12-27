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
import {rpcCall} from './reads.mjs';
const root=new URL('.',import.meta.url),dir=new URL('private-session/',root);
const read=f=>fs.readFileSync(new URL(f,root));
const save=(name,x)=>fs.writeFileSync(new URL(name+'.json',dir),JSON.stringify(x,null,2)+'\n',{flag:'wx',mode:0o600});
const load=name=>JSON.parse(fs.readFileSync(new URL(name+'.json',dir)));
const exists=name=>fs.existsSync(new URL(name+'.json',dir));
const signer=i=>i===1?roles.verifier:roles.nct;
import {ticket,release} from './handoff.mjs';
// One chat-authorised registration. No new decision or browser click is attributed to the user.
const prior='attest-chat-1798292648681',priorSHA='94cb74be2fd6599ff9af9e95d28ebca08799a25d735a96b5f67548110b66127a';
function original(ctx){
 const src=read('private-session/'+prior+'.json');assert.equal(sha(src),priorSHA);
 const chat=JSON.parse(src),data=read('private-session/'+chat.review);
 assert.equal(sha(data),chat.reviewSha256);
 const review=JSON.parse(data),p=review.proposal;
 assert.equal(review.deployment,ctx.completed[0].transactionHash);
 assert.equal(ctx.completed.length,1);
 assert.deepEqual(p,propose(ctx,null,1));
 assert.equal(p.unsignedHash,chat.digest);assert.equal(p.intent,d.intent);
 assert.equal(p.step,'attest');assert.equal(p.from,roles.verifier);assert.equal(p.to,d.t);
 assert.equal(p.maximumWei,'2700000000000000');assert.equal(p.value,0);
 assert(!exists('attest-wallet')&&!exists('attest-handoff')&&!exists('attest-confirmed'));
 return {selected:{p},decision:{action:'PERSONALLY_APPROVE_EXACT_CALL',digest:chat.digest,intent:p.intent,at:chat.recordedAt,source:'user chat, timestamp is transcription time'}};
}
async function main(){
 assert.deepEqual(process.argv.slice(2),['--approved-attest']);
 const mode='--approved-attest',step='attest',index=1,ctx=await restore([load('deploy-confirmed')]);
 const owner=roles.verifier,lock='attest-handoff',result='attest-wallet';
 const priorRecord=original(ctx);
 const identity=mode==='--identity-only',id=randomBytes(24).toString('hex'),port=18763;
 const host='127.0.0.1:'+port,origin='http://'+host,local='attest-live-'+Date.now();
 const library=read('../node_modules/ethers/dist/ethers.umd.min.js');
 assert.equal(sha(library),'fcfd9597005606eabed524ed9f97df69dbc5cac461119a9bb8a4c6b280cfa3f1');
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
   if(req.url==='/operator.js')return send(200,read('attest-client.js'),'application/javascript');
   if(req.url==='/operator.css')return send(200,read('operator.css'),'text/css');
   return send(404,{});
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-review']!==id||req.headers['content-type']!=='application/json')return send(403,{});
  try{
   let raw='';for await(const chunk of req){raw+=chunk;assert(raw.length<=4096)}
   const x=JSON.parse(raw);
   if(req.url==='/stop'&&state!=='released'&&state!=='closed'){
    state='stopped';
    save(local+'-stop',{at:Date.now(),stage:String(x.stage).replace(/[^a-z0-9_: -]/gi,'').slice(0,85),visible:x.visible===true,focused:x.focused===true});
    return send(200,{stopped:true});
   }
   if(req.url==='/info')return send(200,{owner,identity,step,batch:batch.id,
     summary:identity?'仅检查 Sepolia 与指定公开账户。':[
      ['部署审批合约和计时已修正的代币合约，不发行','独立核验员登记担保，不发行','批准 Alice 发行，本次不发行，入块后 30 分钟有效','执行已批准的 Alice 发行'][index],
      '独立模拟批次，交易金额 0 ETH。审批合约 '+d.g,'代币合约 '+d.t,
      '本次仅登记模拟担保，不批准或执行发行。',
      '模拟容量 4 × 25 小时，保证金 4 × £50，托管 £300，累计上限 75。',
      '本次最高费用 '+['0.090798126','0.0027','0.003','0.003'][index]+' Sepolia ETH。',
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
    try{seed=await stageRound(ctx,connectReaders(evidence))}finally{save(local+'-draft-reads',evidence)}
    selected=ticket(ctx,seed);
    assert.deepEqual(selected.p,priorRecord.selected.p);
    state='review';return send(200,{...selected,expectedBalance:seed.balance});
   }
   if(req.url==='/precheck'&&state==='review'){
    assert.equal(x.block,seed.head.hash);assert.equal(x.account,owner);assert.equal(x.chainId,11155111);
    assert.equal(x.balance,seed.balance);assert.equal(x.pending,1);assert.equal(x.latest,1);
    save(local+'-client',{readOnly:true,at:Date.now(),head:seed.head,client:x});state='verified';
    return send(200,{digest:selected.p.unsignedHash});
   }
   if(req.url==='/resume'&&state==='verified'){
    state='checking';
    assert.equal(x.digest,selected.p.unsignedHash);
    decision=original(ctx).decision;
    assert.deepEqual(priorRecord.decision,decision);
    save(local+'-reference',{source:prior+'.json',sha256:priorSHA,at:Date.now(),digest:x.digest,newDecision:false});
    try{pair=await doubleCheck(ctx,logs,index<2?null:{anchor:seed.anchor,proposal:seed.proposal})}finally{save(local+'-checks',logs)}
    state='checked';return send(200,{...ticket(ctx,pair),boundReview:pair.reviewHash,checkedAt:pair.checkedAt});
   }
   if(req.url==='/release'&&state==='checked'){
    state='locking';original(ctx);const record=release(ctx,selected,decision,pair,logs,x,Date.now(),exists(lock));
    assert.deepEqual(selected.p,record.pin.proposal);
    record.sourceSHA256=priorSHA;save(lock,record);state='released';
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
