// Single session. The server can only read RPCs and verify results. No signer or broadcast API.
import fs from 'node:fs';
import http from 'node:http';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {isHexString,keccak256,toQuantity as hex} from 'ethers';
import {roles,batch,sha} from '../prepare.mjs';
import {d,initial,restore,doubleCheck,connectReaders,stageRound} from './stages.mjs';
import {steps} from './policy.mjs';
import {auditAll,validatePair} from './audit.mjs';
import {ticket,release} from './handoff.mjs';
import {inspect} from './inspect.mjs';
import {probe} from '../probe.mjs';
import {statement,marker,verifierNonce,nonce,targets,validateSigned,windowOpen} from '../statement.mjs';
import {common,num} from '../reads.mjs';
const root=new URL('../',import.meta.url),dir=new URL('private-session/',root);
const read=n=>fs.readFileSync(new URL(n,root));
const file=n=>new URL(n+'.json',dir);
const json=n=>JSON.parse(fs.readFileSync(file(n)));
const exists=n=>fs.existsSync(file(n));
const save=(name,x)=>fs.writeFileSync(file(name),JSON.stringify(x,null,2)+'\n',{flag:'wx',mode:0o600});
const boot=Date.now(),key=randomBytes(24).toString('hex'),run='desk-'+boot;
const addr='127.0.0.1',port=18769,origin='http://'+addr+':'+port;
const approvedScope='AUTHORIZED_PREVIEW_ONLY_WALLET_DECIDES';
const trial=JSON.parse(read('evidence/statement-1798318430489/summary.json'));
assert.equal(sha(read('evidence/statement-1798318430489/summary.json')),'7d4395806e03cbab8d306b3b36bf575514b5815e09d44e3b3f1fec3830108b01');
const s=statement(trial.data.until);assert.deepEqual(s,trial.data);assert.deepEqual(json('statement-'+s.digest),s);
initial();windowOpen(s,Math.floor(Date.now()/1000),1800);
const cost=probe(s),lib=read('../node_modules/ethers/dist/ethers.umd.min.js');
assert.equal(sha(lib),'fcfd9597005606eabed524ed9f97df69dbc5cac461119a9bb8a4c6b280cfa3f1');
const locks=['backing',...steps];
// Recover only an authenticated backing result or an already audited public prefix.
const history=[];
if(exists('backing-confirmed')){
 const l=json('backing-lock'),sig=json('backing-signed'),c=json('backing-confirmed');
 assert(/^desk-[0-9]+$/.test(l.run));
 const p=json(l.run+'-backing-checks');
 assert.deepEqual(sig,{...s,signature:sig.signature});validateSigned(sig);
 assert.deepEqual(p,l.pair);assert.equal(p.logHash,sha(JSON.stringify(json(l.run+'-backing-reads'))));
 assert(l.scope===approvedScope&&p.scope===approvedScope);
 assert([c,l,l.client,p.one,p.two].every(x=>x.digest===s.digest));
 assert.deepEqual(p.one.nct,p.two.nct);assert(p.two.started-p.one.started>=61000&&p.two.head.number>p.one.head.number&&p.two.checkedAt-p.one.started<120000);
 assert(l.now>=p.two.checkedAt&&l.now-p.two.checkedAt<=30000&&c.at>=l.now&&c.at<s.until*1000);
 assert(l.client.chainId===11155111&&l.client.account===roles.verifier&&l.client.block===p.two.head.hash&&l.client.marker===marker&&l.client.seq===verifierNonce&&l.client.nctNonce===nonce);
 assert(c.signer===roles.verifier&&c.method==='eth_signTypedData_v4');
 history.push('担保签名已验真　'+s.digest);
 const archived=[];
 for(const k of steps){
  if(!exists(k+'-confirmed'))break;
  const x=json(k+'-confirmed');
  assert(x.pin.step===k&&x.pin.hash===json(k+'-wallet').hash);
  assert.deepEqual(x.pin.proposal,json(k+'-handoff').pin.proposal);
  archived.push(x);
  const replay=await restore(archived,sig);
  assert.deepEqual(replay.completed.at(-1),x.record);
  history.push(k+' 已核验　'+x.pin.hash);
 }
}
assert(history.length<4,'Already complete');
for(const name of locks.slice(history.length))for(const tail of ['lock','handoff','signed','confirmed','wallet'])assert(!exists(name+'-'+tail),'Prior handoff or result. Reconcile first.');
const info={history,batch:batch.id,owner:roles.verifier,nct:roles.nct,alice:roles.alice,statement:s,marker,nonce,verifierNonce,targets};
const start={run,boot,scope:approvedScope,statement:s.digest,batch:batch.id,pendingWalletDecisions:4-history.length,description:'User requested sequential wallet previews. Only signatures and audited receipts establish completion.'};
let index=history.length,state='ready',pair,prepared,ctx,logs,scope,step=locks[index],session,stopped=false;
const mark=(phase,extra={})=>{state=phase;const x={time:Date.now(),step,phase,...extra};fs.appendFileSync(new URL(run+'.jsonl',dir),JSON.stringify(x)+'\n',{mode:0o600});console.log(JSON.stringify(x))};
const stop=(e)=>{if(!stopped){stopped=true;const details={message:String(e.message).slice(0,250),line:String(e.stack).split('\n')[1]?.split('/').at(-1)};save(run+'-stopped',{step,state,...details});mark('stopped',details)}};
async function check(x){
 assert.equal(x.chainId,11155111);assert.equal(x.account,index?roles.nct:roles.verifier);
 const at=Date.now();mark('checking');
 if(!index){
  assert(x.seq===verifierNonce&&x.marker===marker&&x.digest===s.digest);
  logs=[{},{}];
  try{
   const one=await inspect(s,cost,logs[0]);await wait(Math.max(0,one.started+61050-Date.now()));
   const two=await inspect(s,cost,logs[1]);assert.deepEqual(one.nct,two.nct);
   assert(two.started-one.started>=61000&&two.checkedAt-one.started<120000&&two.head.number>one.head.number);
   pair={one,two,at,logHash:sha(JSON.stringify(logs)),scope:approvedScope};
   save(run+'-backing-checks',pair);mark('verified',{block:two.head.number});return two;
  }finally{save(run+'-backing-reads',logs)}
 }
 const signed=json('backing-signed');validateSigned(signed);assert.deepEqual(signed,{...s,signature:signed.signature});
 assert.equal(json('backing-lock').digest,signed.digest);
 ctx=await restore(steps.slice(0,index-1).map(n=>json(n+'-confirmed')),signed);
 const reads={};let seed;
 try{seed=await stageRound(ctx,connectReaders(reads))}finally{save(run+'-'+step+'-seed-reads',reads)}
 prepared=ticket(ctx,seed);
 scope={action:approvedScope,digest:prepared.p.unsignedHash,intent:d.intent,at:Date.now()};
 save(run+'-'+step+'-preview',{prepared,scope,personalDecisionRecorded:false});
 mark('rechecking',{digest:scope.digest,maximumWei:prepared.p.maximumWei});
 logs={};
 try{pair=await doubleCheck(ctx,logs,index===1?null:seed)}finally{save(run+'-'+step+'-reads',logs)}
 const update=ticket(ctx,pair);assert.deepEqual(update.p,prepared.p);
 mark('verified',{block:pair.head.number});return {...update,boundReview:pair.reviewHash,checkedAt:pair.checkedAt};
}
function lock(x){
 const now=Date.now();
 if(index===0){
  windowOpen(s,Math.floor(now/1000),1800);assert(now>=pair.two.checkedAt&&now-pair.two.checkedAt<=30000);
  assert(x.digest===s.digest&&x.block===pair.two.head.hash&&x.marker===marker&&x.seq===verifierNonce&&x.nctNonce===nonce&&x.account===roles.verifier&&x.chainId===11155111);
  save('backing-lock',{run,scope:approvedScope,now,digest:s.digest,pair,client:x});
 }else{
  const record=release(ctx,prepared,scope,pair,logs,x,now,exists(step+'-handoff'));
  assert.deepEqual(prepared.p,record.pin.proposal);save(step+'-handoff',record);
 }
 mark('wallet-preview');return {digest:index?prepared.p.unsignedHash:s.digest};
}
async function audit(hash){
 const until=Date.now()+12*60000,waitLogs={},readers=connectReaders(waitLogs);
 try{
  for(;;){
   assert(Date.now()<until,'Receipt not confirmed. No resubmission.');
   let mined=await Promise.all(readers.map(async r=>{
    try{const receipt=await r('eth_getTransactionReceipt',hash);
     assert.equal(receipt.transactionHash,hash);assert.equal(receipt.status,'0x1','receipt failed');
     const tip=await r('eth_getBlockByNumber','latest',false);
     return num(tip.number)>=num(receipt.blockNumber)+2;
    }catch(e){if(e.message.endsWith('200 "empty"'))return false;throw e}
   }));
   if(mined.every(Boolean))break;await wait(7000);
  }
 }finally{save(run+'-'+step+'-poll',waitLogs)}
 const {pin,machine}=json(step+'-handoff');pin.hash=hash;validatePair(machine,pin);
 const archive={};
 try{
  const record=await auditAll(connectReaders(archive),ctx,pin);
  save(step+'-confirmed',{pin,machine,logs:archive,record});
  return record;
 }catch(e){save(run+'-'+step+'-audit-stop',{hash,logs:archive,error:e.message.slice(0,220)});throw e}
}
async function result(x){
 assert.equal(x.digest,index?prepared.p.unsignedHash:s.digest);
 if(x.status==='REJECTED'||x.status==='UNKNOWN'){
  save(step+'-wallet',{status:x.status,at:Date.now()});throw Error('Wallet '+x.status+'. No resubmission.');
 }
 let record;
 if(index===0){
  assert.equal(x.status,'SIGNED');const signed={...s,signature:x.signature};validateSigned(signed);
  windowOpen(s,Math.floor(Date.now()/1000),300);save('backing-signed',signed);
  record={signer:roles.verifier,digest:s.digest,at:Date.now(),method:'eth_signTypedData_v4'};save('backing-confirmed',record);
 }else{
  assert.equal(x.status,'HASH');assert(isHexString(x.hash,32));
  save(step+'-wallet',{hash:x.hash,status:'HASH',at:Date.now()});mark('awaiting-receipt',{hash:x.hash});record=await audit(x.hash);
 }
 mark('verified-result',record);index++;
 if(index===4){save(run+'-complete',{statement:s.digest,steps:steps.map(n=>json(n+'-confirmed').record)});mark('complete')}
 else{step=locks[index];mark('ready')}
 return {record,index};
}
const server=http.createServer(async(req,res)=>{
 const send=(code,data={},type='application/json')=>{
  res.writeHead(code,{'Cache-Control':'no-store','Content-Type':type+'; charset=utf-8','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'",'X-Content-Type-Options':'nosniff','Cross-Origin-Opener-Policy':'same-origin'});res.end(type==='application/json'?JSON.stringify(data):data);
 };
 if(req.headers.host!==addr+':'+port||req.socket.remoteAddress!==addr)return send(403);
 if(req.method==='GET'){
  if(req.url==='/')return send(200,read('desk/index.html').toString().replace('__SESSION__',key),'text/html');
  if(req.url==='/desk.js')return send(200,read('desk/desk.js'),'text/javascript');
  if(req.url==='/ethers.js')return send(200,lib,'text/javascript');
  if(req.url==='/desk.css')return send(200,read('desk/desk.css'),'text/css');
  return send(404);
 }
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-review']!==key||req.headers['content-type']!=='application/json')return send(403);
 try{
  let raw='';for await(const part of req){raw+=part;assert(raw.length<=4096)}
  const x=JSON.parse(raw);
  if(req.url==='/info')return send(200,{...info,index,state});
  if(stopped||index>=4||x.index!==index||!isHex(x.session))return send(409);
  if(req.url==='/begin'&&state==='ready'&&!session){session=x.session;mark('ready',{attached:true});return send(200,{ok:true})}
  if(session!==x.session)return send(409);
  if(req.url==='/notice'){mark(state,{client:String(x.note).slice(0,80)});return send(200,{})}
  if(req.url==='/check'&&state==='ready')return send(200,await check(x));
  if(req.url==='/lock'&&state==='verified')return send(200,lock(x));
  if(req.url==='/result'&&state==='wallet-preview'){mark('processing');return send(200,await result(x))}
  return send(409);
 }catch(e){stop(e);return send(409,{stopped:true})}
});
function isHex(x){return typeof x==='string'&&/^[a-f0-9]{40}$/.test(x)}
if(process.argv[2]==='--serve'){
 save(run+'-scope',start);server.timeout=0;server.listen(port,addr,()=>{mark('ready',{origin})});
}else{assert.equal(process.argv[2],'--check');console.log('Verified inputs. No listener or wallet.')}
