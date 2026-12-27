// Separate Verifier flow. No transaction, network change or delegation RPC is exposed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {setTimeout as wait} from 'node:timers/promises';
import {keccak256,toQuantity as hex} from 'ethers';
import {d,connectReaders,initial,limits} from './stages.mjs';
import {batch,roles,sha,fixed} from './prepare.mjs';
import {statement,marker,verifierNonce,nonce,targets,validateSigned,windowOpen} from './statement.mjs';
import {common,agree,num,header,identity} from './reads.mjs';
import {probe} from './probe.mjs';
const root=new URL('.',import.meta.url),dir=new URL('private-session/',root);
const file=n=>new URL(n+'.json',dir);
const save=(n,x)=>fs.writeFileSync(file(n),JSON.stringify(x,null,2)+'\n',{mode:0o600,flag:'wx'});
const read=n=>fs.readFileSync(new URL(n,root));
const has=n=>fs.existsSync(file(n));
const action='PERSONALLY_AUTHORIZE_BACKING_ONLY';
export async function inspect(s,cost,logs){
 const readers=connectReaders(logs),started=Date.now(),head=await common(readers),tag=hex(head.number);
 assert.deepEqual(statement(s.until),s);
 windowOpen(s,head.time,1800);windowOpen(s,Math.floor(Date.now()/1000),1800);
 const tx={from:roles.nct,data:cost.data,value:'0x0',gas:hex(limits[0]),maxFeePerGas:hex(fixed.maxFeePerGas),maxPriorityFeePerGas:hex(fixed.maxPriorityFeePerGas)};
 const records=await Promise.all(readers.map(async r=>{
  const account=await identity(r,roles.nct,tag);
  assert(account.nonce===nonce&&BigInt(account.balance)>=106000000000000000n);
  const price=num(await r('eth_gasPrice'));
  assert(price>0&&price<=Number(fixed.maxFeePerGas)&&head.baseFee+Number(fixed.maxPriorityFeePerGas)<=Number(fixed.maxFeePerGas));
  for(const a of targets)assert.deepEqual(await identity(r,a,tag),{nonce:0,balance:'0'});
  for(const t of [tag,'latest','pending']){
   assert.equal(await r('eth_getCode',roles.verifier,t),marker);
   assert.equal(num(await r('eth_getTransactionCount',roles.verifier,t)),verifierNonce);
   assert.equal(await r('eth_getCode',roles.alice,t),'0x');
  }
  const est={...tx};delete est.gas;
  const gas=num(await r('eth_estimateGas',est,tag));assert(gas>0&&Math.ceil(gas*1.2)<=50000000);
  assert.equal(keccak256(await r('eth_call',tx,tag)),keccak256(cost.result));
  assert.deepEqual(header(await r('eth_getBlockByNumber',tag,false)),head);
  return {account,gas,price};
 }));
 const nct=agree(records.map(x=>x.account)),checkedAt=Date.now();
 assert(checkedAt-started<60000);return {head,started,checkedAt,nct,records,digest:s.digest};
}
async function main(){
 const [mode,arg,...rest]=process.argv.slice(2);
 assert(!rest.length&&['--identity-only','--sign-reviewed','--draft'].includes(mode));initial();
 fs.mkdirSync(dir,{mode:0o700,recursive:true});
 for(const f of ['backing-signed','backing-lock','deploy-handoff'])assert(!has(f),'existing decision or unknown result');
 if(mode==='--draft'){
  assert(/^statement-\d+$/.test(arg));const folder='evidence/'+arg+'/';
  const trial=JSON.parse(read(folder+'summary.json'));
  assert(trial.passed&&trial.wallet===false&&trial.approved===false&&trial.signed===false);
  assert.equal(sha(read(folder+'logs.json')),trial.logSHA256);
  const s=statement(trial.data.until);assert.deepEqual(trial.data,s);
  assert(trial.rounds.length===2&&trial.rounds.every(x=>x.digest===s.digest&&x.records.length===3));
  windowOpen(s,Math.floor(Date.now()/1000),3600);
  save('statement-'+s.digest,s);console.log(s);return;
 }
 const identityOnly=mode==='--identity-only';
 assert(identityOnly?!arg:/^0x[0-9a-f]{64}$/.test(arg));
 const s=identityOnly?null:JSON.parse(fs.readFileSync(file('statement-'+arg)));
 if(s){assert.deepEqual(s,statement(s.until));assert.equal(s.digest,arg);windowOpen(s,Math.floor(Date.now()/1000),1800)}
 const cost=s?probe(s):null,local='verifier-'+Date.now(),id=randomBytes(24).toString('hex');
 const port=18769,host='127.0.0.1:'+port,origin='http://'+host;
 const lib=read('../node_modules/ethers/dist/ethers.umd.min.js');
 assert.equal(sha(lib),'fcfd9597005606eabed524ed9f97df69dbc5cac461119a9bb8a4c6b280cfa3f1');
 let state='start',pair;
 const server=http.createServer(async(req,res)=>{
  const send=(n,data={},mime='application/json')=>{
   res.writeHead(n,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
   'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'",
   'X-Content-Type-Options':'nosniff','Cross-Origin-Opener-Policy':'same-origin'});
   res.end(mime==='application/json'?JSON.stringify(data):data);
  };
  if(req.headers.host!==host||req.socket.remoteAddress!=='127.0.0.1')return send(403);
  if(req.method==='GET'){
   if(req.url==='/')return send(200,read('operator.html').toString().replace('__SESSION__',id).replace('完整未签名交易及输入','完整担保消息（不发交易）'),'text/html');
   if(req.url==='/ethers.js')return send(200,lib,'application/javascript');
   if(req.url==='/operator.css')return send(200,read('operator.css'),'text/css');
   if(req.url==='/operator.js')return send(200,read('verifier.js'),'application/javascript');
   return send(404);
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-review']!==id||req.headers['content-type']!=='application/json')return send(403);
  try{
   let raw='';for await(const part of req){raw+=part;assert(raw.length<=2048)}
   const x=JSON.parse(raw);
   if(req.url==='/info')return send(200,{owner:roles.verifier,batch:batch.id,identity:identityOnly,statement:s,marker,nct:roles.nct,nonce,verifierNonce,targets});
   assert.equal(x.account,roles.verifier);assert.equal(x.chainId,11155111);
   if(req.url==='/account'&&state==='start'){
    assert.equal(x.marker,marker);assert.equal(x.seq,verifierNonce);
    save(local+'-identity',{...x,at:Date.now(),identityOnly});state=identityOnly?'closed':'ready';
    return send(200,{identityOnly});
   }
   if(identityOnly)return send(403);
   assert.equal(x.digest,s.digest);
   if(req.url==='/check'&&state==='ready'){
    state='checking';assert.equal(x.action,action);
    const decidedAt=Date.now(),logs=[{},{}];
    save(local+'-decision',{decidedAt,digest:s.digest,action,scope:'Conditional user click, not an authenticated signature'});
    try{
     const one=await inspect(s,cost,logs[0]);await wait(Math.max(0,one.started+61050-Date.now()));
     const two=await inspect(s,cost,logs[1]);assert.deepEqual(one.nct,two.nct);
     assert(two.started-one.started>=61000&&two.checkedAt-one.started<120000&&two.head.number>one.head.number);
     pair={one,two,decidedAt,logHash:sha(JSON.stringify(logs))};save(local+'-pair',pair);
    }finally{save(local+'-reads',logs)}
    state='checked';return send(200,pair.two);
   }
   if(req.url==='/lock'&&state==='checked'){
    state='locking';const now=Date.now();windowOpen(s,Math.floor(now/1000),1800);
    assert(now>=pair.two.checkedAt&&now-pair.two.checkedAt<=30000);
    assert(x.block===pair.two.head.hash&&x.marker===marker&&x.seq===verifierNonce&&x.nctNonce===nonce);
    save('backing-lock',{local,action,now,digest:s.digest,pair,client:x});state='released';
    return send(200,{digest:s.digest});
   }
   if(req.url==='/result'&&state==='released'){
    state='closed';
    if(x.status==='SIGNED'){
     const signed={...s,signature:x.signature};validateSigned(signed);windowOpen(s,Math.floor(Date.now()/1000),300);
     save('backing-signed',signed);
    }else assert(['REJECTED','UNKNOWN'].includes(x.status));
    save(local+'-result',{status:x.status,digest:s.digest,at:Date.now()});return send(200,{status:x.status});
   }
   return send(409);
  }catch(e){state='stopped';console.error(e.name,'stopped');return send(409)}
 });
 server.listen(port,'127.0.0.1',()=>console.log(mode,origin));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main();
