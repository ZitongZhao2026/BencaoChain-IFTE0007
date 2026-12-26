// Only the person at the browser can ask MetaMask to review this exact registration.
// This loopback server has no signing or submission interface.
import http from 'node:http';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Transaction} from 'ethers';
import {check,inspect} from '../synced-fresh.mjs';
import {proposal as p,call,d} from '../assess.mjs';
const port=18784,host='127.0.0.1',origin='http://'+host+':'+port;
const base=new URL('.',import.meta.url),read=f=>fs.readFileSync(new URL(f,base));
const digest=b=>createHash('sha256').update(b).digest('hex');
const unsignedHash=Transaction.from({type:2,chainId:11155111,nonce:1,to:d.t,value:0n,data:call.data,
 gasLimit:BigInt(call.gas),maxFeePerGas:BigInt(call.maxFeePerGas),maxPriorityFeePerGas:BigInt(call.maxPriorityFeePerGas),accessList:[]}).unsignedHash;
assert.equal(unsignedHash,p.unsignedHash);
const humanTerms=Object.freeze({action:'CONDITIONAL_APPROVAL_ONE_ATTEST_ONLY_PERSONAL_WALLET_CONFIRMATION_REQUIRED',
 requestID:p.requestID,unsignedHash,chain:11155111,account:call.from.toLowerCase(),target:d.t,method:'attest',proof:p.proof,version:1,
 hours:[25,25,25,25],bondPence:[5000,5000,5000,5000],escrowPence:30000,expires:1799193600,limit:75,issuance:0,
 valueWei:'0',nonce:1,gas:1800000,maxFee:'1500000000',priority:'1000000000',maxCostWei:p.maximumCostWei});
const assets=new Map(),source=JSON.parse(read('../verifier-identity/manifest.json'));
for(const [file,hash] of Object.entries(source.files)){
 if(!file.startsWith('public/'))continue;
 const buf=read('../verifier-identity/'+file);assert.equal(digest(buf),hash);
 assets.set(file==='public/index.html'?'/':file.slice(6),buf);
}
const lib=read('../../../node_modules/ethers/dist/ethers.umd.min.js');
assert.equal(digest(lib),'fcfd9597005606eabed524ed9f97df69dbc5cac461119a9bb8a4c6b280cfa3f1');
assets.set('/attest/ethers.js',lib);
for(const f of ['index.html','ui.js','style.css','quantities.js'])assets.set('/attest/'+(f==='index.html'?'':f),read(f));
const key=randomBytes(24).toString('hex'),frozen=digest(read('workstation.sha256'));
const checkHistory=()=>{
 for(const row of read('../paced-approval/head.sha256').toString().trim().split('\n')){
  const [sum,name]=row.split('  ');assert.equal(digest(read('../paced-approval/'+name)),sum);
 }
 const mismatch=JSON.parse(read('../paced-approval/head-observation.json'));
 assert(mismatch.gap===2&&mismatch.completedRounds===0&&!mismatch.approvalReusable);
 assert(mismatch.seal===digest(read('../paced-approval/reads/archive.json')));
 assert.deepEqual(fs.readdirSync(new URL('../paced-approval/session/',base)).sort(),['01-review-request.json','02-stopped.json']);
 for(const row of read('../aligned-approval/limit.sha256').toString().trim().split('\n')){
  const [sum,name]=row.split('  ');assert.equal(digest(read('../aligned-approval/'+name)),sum);
 }
 const previous=JSON.parse(read('../aligned-approval/limit-observation.json'));
 assert(previous.http===429&&previous.completedRounds===0&&!previous.approvalReusable);
 assert(previous.seal===digest(read('../aligned-approval/reads/archive.json')));
 assert.deepEqual(fs.readdirSync(new URL('../aligned-approval/session/',base)).sort(),['01-review-request.json','02-stopped.json']);
 for(const row of read('../approval/stop.sha256').toString().trim().split('\n')){
  const [sum,name]=row.split('  ');assert.equal(digest(read('../approval/'+name)),sum);
 }
 const prev=JSON.parse(read('../approval/session/03-browser-stopped.json'));
 assert(prev.stage==='tip'&&prev.seal===digest(read('../approval/reads/archive.json')));
 assert(!fs.existsSync(new URL('../approval/session/03-presentation-check.json',base)));
 assert(!fs.existsSync(new URL('../approval/session/04-wallet-result.json',base)));
 check();assert.equal(digest(read('workstation.sha256')),frozen);
 for(const row of read('workstation.sha256').toString().trim().split('\n')){
  const [hash,file]=row.split('  ');assert.equal(digest(read(file)),hash,file);
 }
};
checkHistory();
const folder=fileURLToPath(new URL('session/',base));
let phase=fs.existsSync(folder)||fs.existsSync(new URL('reads/',base))?'closed':'ready',review,seal;
function record(name,obj){
 const out=JSON.stringify(obj,null,2)+'\n';
 const fd=fs.openSync(folder+name+'.json','wx',0o600);
 try{fs.writeFileSync(fd,out);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 return digest(out);
}
const app=http.createServer(async(req,res)=>{
 const url=req.url;
 function reply(code,data,type='application/json'){
  if(res.destroyed||res.writableEnded)return;
  res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
   'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src "+(url==='/attest/'?"'self'":"'none'")+"; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
   'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'});
  res.end(Buffer.isBuffer(data)?data:JSON.stringify(data));
 }
 try{
  assert(req.headers.host===host+':'+port&&req.socket.remoteAddress===host);
  if(req.method==='GET'&&assets.has(url))return reply(200,assets.get(url),url.endsWith('.js')?'text/javascript':url.endsWith('.css')?'text/css':'text/html');
  assert(req.headers['sec-fetch-site']==='same-origin'&&req.headers['sec-fetch-mode']==='cors');
  if(req.method==='GET'&&url==='/attest/terms')return reply(200,{p,key,phase,humanTerms,call});
  assert(req.method==='POST'&&req.headers.origin===origin&&req.headers['content-type']==='application/json'&&req.headers['x-bcu-review']===key);
  let body='';for await(const b of req){body+=b;assert(body.length<4096)}
  const x=JSON.parse(body);
  const at=Date.now();
  if(url==='/attest/start'){
   checkHistory();assert.equal(phase,'ready');
   assert.deepEqual(x,humanTerms);
   assert(!fs.existsSync(new URL('reads/',base)));phase='checking';
   fs.mkdirSync(folder,{mode:0o700});
   record('01-review-request',{timeMs:at,source:'Conditional approval by local button before fresh reads. Requires separate wallet confirmation. User identity is not proven by a button.',request:x,proposal:p,
     sourceDigest:digest(read('workstation.sha256'))});
   try{
    review=await inspect(()=>!res.destroyed&&Date.now()-at<135000,x);assert(review.expiresMs>Date.now()&&!res.destroyed);
    seal=digest(read('reads/archive.json'));
    record('02-read-result',{review,sha256:seal});phase='reviewed';
    return reply(200,{review,seal,call});
   }catch(e){phase='closed';record('02-stopped',{timeMs:Date.now(),reason:String(e.message).slice(0,200)});return reply(409,{stopped:true})}
  }
  if(url==='/attest/stopped'){
   assert.equal(phase,'reviewed');phase='closed';
   assert(['screen','identity','tip','comparison','handoff'].includes(x.stage));
   for(const k of ['visible','focused','topLevel','changed','blurSeen','hiddenSeen'])assert.equal(typeof x[k],'boolean');
   assert(['none','accountsChanged','chainChanged','disconnect','provider'].includes(x.walletEvent));
   const {stage,visible,focused,topLevel,changed,blurSeen,hiddenSeen,walletEvent,blocks}=x;
   assert(Array.isArray(blocks)&&blocks.length<=3);
   for(const b of blocks)assert(['fixed','before','after'].includes(b.kind)&&/^0x[0-9a-f]{64}$/.test(b.hash)&&Number.isSafeInteger(b.number));
   record('03-browser-stopped',{timeMs:at,stage,visible,focused,topLevel,changed,blurSeen,hiddenSeen,walletEvent,blocks,seal});
   return reply(200,{stored:true});
  }
  if(url==='/attest/present'){
   checkHistory();assert.equal(phase,'reviewed');phase='closed';
   const {wallet,blocks,...pin}=x;
   assert.deepEqual(blocks,['fixed','before','after'].map(kind=>({kind,number:review.head.number,hash:review.head.hash})));
   assert.deepEqual(wallet,{latest:'1',pending:'1',balance:BigInt(review.balance).toString(),gateHash:d.gateCodeHash,tokenHash:d.tokenCodeHash,trial:true,estimate:BigInt(review.estimate).toString()});
   assert.deepEqual(pin,{seal,head:review.head.hash,account:call.from.toLowerCase(),unsignedHash,requestID:p.requestID});
   assert(at>=review.checkedMs&&at+15000<review.expiresMs&&digest(read('reads/archive.json'))===seal);
   record('03-presentation-check',{timeMs:at,remainingMs:review.expiresMs-at,unsignedHash,...x,scope:'Permission to show the reviewed registration in the wallet only. No signature or receipt observed.'});
   phase='presenting';return reply(200,{until:review.expiresMs,seal});
  }
  if(url==='/attest/outcome'){
   assert.equal(phase,'presenting');phase='closed';
   assert(['REJECTED','UNKNOWN','HASH','NOT_OPENED'].includes(x.status));
   assert(x.status==='HASH'?/^0x[0-9a-f]{64}$/.test(x.hash):x.hash===null);
   record('04-wallet-result',{timeMs:at,status:x.status,hash:x.hash,receivedBeforeDeadline:at<review.expiresMs,verified:false});
   return reply(200,{stored:true});
  }
  return reply(404,{});
 }catch{reply(403,{stopped:true})}
});
if(process.argv.length===3&&process.argv[2]==='--serve')app.listen(port,host,()=>console.log(origin+'/attest/ '+phase));
else {assert.equal(process.argv.length,2);console.log('Offline verification only',phase,unsignedHash);}
