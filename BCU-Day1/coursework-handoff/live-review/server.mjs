// Local NCT workstation. No key material, wallet RPC, signing or transaction broadcast on this server.
import http from 'node:http';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Transaction} from 'ethers';
import {config,inspect,verifyStoppedSession,previousSeal,priorStoppedSeal} from './deploy.mjs';
const port=18783,host='127.0.0.1',origin='http://'+host+':'+port;
const base=new URL('.',import.meta.url),read=f=>fs.readFileSync(new URL(f,base));
const digest=b=>createHash('sha256').update(b).digest('hex');
const {p,creationCall}=config;
const unsignedHash=Transaction.from({type:2,chainId:11155111,nonce:9,to:null,value:0n,data:creationCall.data,
 gasLimit:BigInt(creationCall.gas),maxFeePerGas:BigInt(creationCall.maxFeePerGas),
 maxPriorityFeePerGas:BigInt(creationCall.maxPriorityFeePerGas),accessList:[]}).unsignedHash;
const humanTerms=Object.freeze({action:'APPROVE_ONE_EXACT_CREATE_CONDITIONAL_ON_FRESH_CHECKS_AND_PERSONAL_WALLET_CONFIRMATION',
 previousSeal,priorStoppedSeal,unsignedHash,chain:11155111,account:p.operator.toLowerCase(),creationHash:p.creationHash,nonce:9,
 gate:p.predictedGate,child:p.predictedChild,valueWei:'0',gas:p.proposedGasLimit,maxFee:p.proposedMaxFeePerGasWei,
 priority:p.proposedPriorityFeeCapWei,maximumTestETH:p.maximumTestETH});
const source=JSON.parse(read('../account-review/manifest.json'));
const observation=JSON.parse(read('../account-review/connection-observation.json'));
assert(observation.chainId===p.chainId&&observation.firstAccount===p.operator.toLowerCase());
const assets=new Map();
for(const [file,hash] of Object.entries(source.files)){
 const buf=read('../account-review/'+file);assert.equal(digest(buf),hash);
 assets.set(file==='public/index.html'?'/':file.slice(6),buf);
}
for(const row of read('workstation.sha256').toString().trim().split('\n')){
 const [hash,file]=row.split('  ');assert.equal(digest(read(file)),hash,file);
}
const lib=read('../../node_modules/ethers/dist/ethers.umd.min.js');
assert.equal(digest(lib),'fcfd9597005606eabed524ed9f97df69dbc5cac461119a9bb8a4c6b280cfa3f1');
assets.set('/deploy/',read('index.html'));assets.set('/deploy/ui.js',read('ui.js'));
assets.set('/deploy/ethers.js',lib);assets.set('/deploy/style.css',read('style.css'));
const key=randomBytes(24).toString('hex');
const checkHistory=()=>{
 verifyStoppedSession();
 assert.deepEqual(fs.readdirSync(new URL('deployment-session/',base)).sort(),['01-review-request.json','02-read-result.json']);
 assert.equal(digest(read('original-evidence.sha256')),'9197ad9240a2eb8b6e545c585a01086e466a9ca820afff4840ad36de1bdc76d7');
 for(const row of read('original-evidence.sha256').toString().trim().split('\n')){
  const [hash,name]=row.split('  ');assert.equal(digest(read(name)),hash);
 }
};
checkHistory();
assets.set('/deploy/quantities.js',read('quantities.js'));
const folder=fileURLToPath(new URL('matched-session/',base));
let phase=fs.existsSync(folder)||fs.existsSync(new URL('matched-reads/',base))?'closed':'ready',review,seal;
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
   'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src "+(url==='/deploy/'?"'self'":"'none'")+"; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
   'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'});
  res.end(Buffer.isBuffer(data)?data:JSON.stringify(data));
 }
 try{
  assert(req.headers.host===host+':'+port&&req.socket.remoteAddress===host);
  if(req.method==='GET'&&assets.has(url))return reply(200,assets.get(url),url.endsWith('.js')?'text/javascript':url.endsWith('.css')?'text/css':'text/html');
  assert(req.headers['sec-fetch-site']==='same-origin'&&req.headers['sec-fetch-mode']==='cors');
  if(req.method==='GET'&&url==='/deploy/terms')return reply(200,{p,key,phase,humanTerms,creationCall});
  assert(req.method==='POST'&&req.headers.origin===origin&&req.headers['content-type']==='application/json'&&req.headers['x-bcu-review']===key);
  let body='';for await(const b of req){body+=b;assert(body.length<1536)}
  const x=JSON.parse(body);
  const at=Date.now();
  if(url==='/deploy/start'){
   checkHistory();assert.equal(phase,'ready');
   assert.deepEqual(x,humanTerms);
   assert(!fs.existsSync(new URL('matched-reads/',base)));phase='checking';
   fs.mkdirSync(folder,{mode:0o700});
   record('01-review-request',{timeMs:at,source:'Conditional approval by local button before fresh reads. Requires separate wallet confirmation. User identity is not proven by a button.',request:x,proposal:p,
     sourceDigest:digest(read('workstation.sha256'))});
   try{
    review=await inspect(()=>!res.destroyed&&Date.now()-at<135000);assert(review.expiresMs>Date.now()&&!res.destroyed);
    seal=digest(read('matched-reads/archive.json'));
    record('02-read-result',{review,sha256:seal});phase='reviewed';
    return reply(200,{review,seal,creationCall});
   }catch(e){phase='closed';record('02-stopped',{timeMs:Date.now(),reason:String(e.message).slice(0,200)});return reply(409,{stopped:true})}
  }
  if(url==='/deploy/stopped'){
   assert.equal(phase,'reviewed');phase='closed';
   assert(['screen','identity','tip','comparison','handoff'].includes(x.stage));
   for(const k of ['visible','focused','topLevel','changed','blurSeen','hiddenSeen'])assert.equal(typeof x[k],'boolean');
   assert(['none','accountsChanged','chainChanged','disconnect','provider'].includes(x.walletEvent));
   const {stage,visible,focused,topLevel,changed,blurSeen,hiddenSeen,walletEvent}=x;
   record('03-browser-stopped',{timeMs:at,stage,visible,focused,topLevel,changed,blurSeen,hiddenSeen,walletEvent,seal});
   return reply(200,{stored:true});
  }
  if(url==='/deploy/present'){
   checkHistory();assert.equal(phase,'reviewed');phase='closed';
   const {wallet,...pin}=x;
   assert.deepEqual(wallet,{latest:'9',pending:'9',balance:BigInt(review.balance).toString(),gateEmpty:true,childEmpty:true,
     runtime:p.predictedGateRuntimeHash,estimate:BigInt(review.estimate).toString()});
   assert.deepEqual(pin,{seal,head:review.head.hash,account:p.operator.toLowerCase(),creationHash:p.creationHash});
   assert(at>=review.checkedMs&&at+15000<review.expiresMs&&digest(read('matched-reads/archive.json'))===seal);
   record('03-presentation-check',{timeMs:at,remainingMs:review.expiresMs-at,unsignedHash,...x,scope:'Permission to show the reviewed creation in the wallet only. No signature or receipt observed.'});
   phase='presenting';return reply(200,{until:review.expiresMs,seal});
  }
  if(url==='/deploy/outcome'){
   assert.equal(phase,'presenting');phase='closed';
   assert(['REJECTED','UNKNOWN','HASH','NOT_OPENED'].includes(x.status));
   assert(x.status==='HASH'?/^0x[0-9a-f]{64}$/.test(x.hash):x.hash===null);
   record('04-wallet-result',{timeMs:at,status:x.status,hash:x.hash,receivedBeforeDeadline:at<review.expiresMs,verified:false});
   return reply(200,{stored:true});
  }
  return reply(404,{});
 }catch{reply(403,{stopped:true})}
});
app.listen(port,host,()=>console.log(origin+'/deploy/ '+phase));
