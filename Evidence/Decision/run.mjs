// In-process EVM, synthetic senders and time. No RPC, signing or private keys.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const root=new URL('../../BCU-Day1/',import.meta.url),req=createRequire(new URL('package.json',root));
const {VM}=req('@ethereumjs/vm'),{Common,Hardfork}=req('@ethereumjs/common'),{Block}=req('@ethereumjs/block'),
 {Address,bytesToHex,hexToBytes}=req('@ethereumjs/util'),solc=req('solc'),
 {Interface,concat,id,AbiCoder,keccak256}=req('ethers');
const read=u=>fs.readFileSync(u,'utf8'),life=read(new URL('LocalControls/lifecycle/Lifecycle.sol',root));
const sourceHash=createHash('sha256').update(life).digest('hex');
assert.equal(sourceHash,'ff6b13e2e0721db30b805d1fc74be31927a73a030d2098b260c6b56e191475d6');
const sources={'Lifecycle.sol':{content:life},'IntegratedLab.sol':{content:read(new URL('../Integrated-75/IntegratedLab.sol',import.meta.url))}};
const out=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources,settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}}),{import:n=>{
 assert(n.startsWith('@openzeppelin/')&&!n.includes('..'));return {contents:read(new URL('node_modules/'+n,root))};
}}));
assert.deepEqual(out.errors?.filter(e=>e.severity==='error')??[],[]);
const lab=out.contracts['IntegratedLab.sol'].IntegratedLab,g=new Interface(lab.abi),l=new Interface(out.contracts['Lifecycle.sol'].Lifecycle.abi);
const common=Common.custom({chainId:31337},{hardfork:Hardfork.Shanghai}),vm=await VM.create({common});
const roles=Object.fromEntries(['Operator','Reviewer','Verifier','Alice','Bob','Carol','D'].map((k,i)=>[k,'0x'+String(1001+i).padStart(40,'0')]));
const {Operator,Reviewer,Verifier,Alice,Bob,Carol,D}=roles,trace=[],coder=AbiCoder.defaultAbiCoder();
// One local VM. The record mode takes live commands. Verification repeats only recorded choices.
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {baseline} from './rules.mjs';
const name=process.argv[3];assert(/^[a-f0-9]{6}$/.test(name));
const at=n=>new URL(name+'/'+n,import.meta.url), sha=x=>createHash('sha256').update(x).digest('hex');
const docs=JSON.parse(read(at('inputs.json'))),a=docs.allocation,f=docs.facilities;
const batch=a.id,epoch=Date.parse('2027-01-01T00:00:00Z')/1000-1;
const schedule=id(JSON.stringify(a)),proof=id(JSON.stringify(docs));
assert.equal(a.chain,31337);assert.equal(a.budgetPence,a.reservationPence+f.escrowPence);
assert.equal(f.validForIssueSeconds,900);
for(const x of Object.values(docs))assert(Date.parse(x.issued)<epoch*1000);
let stamp=epoch+1;
let height=1,gate,token;
async function call(from,to,data,expected=null){
 await vm.evm.journal.cleanup();vm.stateManager.originalStorageCache.clear();
 const caller=Address.fromString(from),block=Block.fromBlockData({header:{number:BigInt(height),timestamp:BigInt(Math.max(stamp,epoch+height)),gasLimit:60000000n,baseFeePerGas:1n}},{common});
 const r=await vm.evm.runCall({caller,origin:caller,block,...(to?{to:Address.fromString(to)}:{}),gasPrice:1000000000n,gasLimit:50000000n,data:hexToBytes(data)});
 const x=r.execResult,raw=bytesToHex(x.returnValue),reason=x.exceptionError?(raw.startsWith('0x08c379a0')?g.parseError(raw).args[0]:x.exceptionError.error):null;
 assert.equal(reason,expected);
 const logs=(x.logs??[]).map(([a,t,b])=>{const e=(bytesToHex(a).toLowerCase()===gate?.toLowerCase()?g:l).parseLog({topics:t.map(v=>bytesToHex(v)),data:bytesToHex(b)});return [e.name,...e.args.map(String)]});
 return {raw,reason,logs,created:r.createdAddress?.toString()};
}
const deployment=await call(Operator,null,concat(['0x'+lab.evm.bytecode.object,g.encodeDeploy([Reviewer,Verifier,[Alice,Carol,Bob,D],schedule,proof])]));
gate=deployment.created;
async function view(abi,name,...args){
 const r=await call(D,abi===g?gate:token,abi.encodeFunctionData(name,args));
 return abi.decodeFunctionResult(name,r.raw);
}
token=(await view(g,'token'))[0];
assert.equal((await view(l,'issuer'))[0].toLowerCase(),gate);
assert.equal((await view(l,'verifier'))[0],Verifier);
const expiry=epoch+901;
height++;
const backing=await call(Verifier,token,l.encodeFunctionData('attest',[f.hours,f.bondPence,f.escrowPence,proof,expiry]));
assert.deepEqual(backing.logs,[['Evidence',proof,'75',String(expiry)]]);
const people=['Alice','Bob','Carol'],ids=[],calls=[];
for(const [i,n] of people.entries()){
 const [key,data]=await view(g,'proposal',roles[n]);ids.push(key);calls.push(data);
 assert.equal(key,keccak256(coder.encode(['uint256','address','address','uint256','bytes'],[31337,gate,token,0,data])));
 const args=l.decodeFunctionData('issue',data);
 assert.deepEqual([...args],[roles[n],12n,[8n,17n,14n][i],args[3],schedule,proof,1n,BigInt(expiry)]);
}
assert.equal(new Set(ids).size,3);
const get=async(n,...args)=>Number((await view(l,n,...args))[0]);
const start=await get('bookEnd'),end=await get('deliveryEnd');
assert.equal(start,Date.parse(f.begin)/1000);assert.equal(end,Date.parse(f.endExclusive)/1000);
assert.equal(await get('tradeEnd'),epoch+1+86400);assert.equal(await get('cancelEnd'),epoch+1+172800);
assert(Math.floor((end-start-1)/3600)>=Math.max(...f.hours));
const plan=people.map((n,i)=>{
 const args=l.decodeFunctionData('issue',calls[i]);
 assert.deepEqual(a.awards[i],[Number(args[1]),Number(args[2])]);
 return {batch,chain:31337,gate,token,method:'issue',issuer:gate,project:n,to:roles[n],base:Number(args[1]),reward:Number(args[2]),request:args[3],proof,schedule,version:1,expiry,value:0,gasPriceCeilingWei:1000000000,callData:calls[i],callId:ids[i]};
});
let accepted;
async function state(){
 const balances=[],approvals=[];
 for(const [i,n] of people.entries()){
  const a=roles[n],pair=[];
  for(const k of [101,102]){
   pair.push(Number((await view(l,'balanceOf',a,k))[0]));
   assert.equal((await view(l,'locked',a,k))[0],0n);
  }
  balances.push(pair);
  const spent=(await view(g,'spent',ids[i]))[0];
  assert.equal((await view(l,'used',l.decodeFunctionData('issue',calls[i])[3]))[0],spent);
  approvals.push([Number((await view(g,'approvedAt',ids[i]))[0]),spent]);
 }
 const cumulative=Number((await view(l,'cumulative'))[0]);
 assert.equal(cumulative,balances.flat().reduce((a,b)=>a+b));
 return {balances,cumulative,approvals};
}
async function step(action,i,idx=i,expected=null){
 height++;const before=await state(),from=action==='approve'?Reviewer:Operator;
 const command=accepted[idx];
 assert.deepEqual(command,plan[idx]);
 const r=await call(from,gate,g.encodeFunctionData(action,[accepted[i].to,command.callId]),expected),after=await state();
 const want=structuredClone(before);
 if(expected)assert.equal(r.logs.length,0);
 else if(action==='approve'){
  assert.deepEqual(r.logs,[['TestApproval',ids[i],Reviewer,calls[i]]]);want.approvals[i]=[height,false];
 }else{
  assert.deepEqual(r.logs.map(x=>x[0]),['TransferSingle','TransferSingle','Issued','TestExecution']);
  const w=[8,17,14][i];want.balances[i]=[12,w];want.cumulative+=12+w;want.approvals[i][1]=true;
  assert.deepEqual(r.logs[2],['Issued',l.decodeFunctionData('issue',calls[i])[3],roles[people[i]],'12',String(w)]);
  assert.deepEqual(r.logs[3],['TestExecution',ids[i],String(want.cumulative)]);
 }
 assert.deepEqual(after,want);
 trace.push({height,time:epoch+height,action,from,holder:people[i],key:ids[idx],expected:expected??'pass',observed:r.reason??'pass',logs:r.logs,before,after});
}
const keys=['Alice','Bob','Carol','D'],sum=xs=>xs.reduce((n,x)=>n+x,0);
const pack=x=>JSON.stringify(x),hash=x=>sha(pack(x)),journal=[],execution=[],files={};
const byCentre=async k=>{const out=[];for(let i=0;i<4;i++)out.push(await get(k,i));return out};
async function ledger(){
 const balances=[],locked=[],cash=[];
 for(const n of keys){
  const who=roles[n];
  balances.push([await get('balanceOf',who,101),await get('balanceOf',who,102)]);
  locked.push([await get('locked',who,101),await get('locked',who,102)]);
  cash.push(await get('cash',who));
 }
 const issued=await get('cumulative'),burned=await get('burned'),escrow=await get('escrow');
 const reserved=await byCentre('reserved'),paid=await byCentre('paid'),delivered=await byCentre('delivered');
 const pendingRelease=await byCentre('pendingRelease');
 assert.equal(sum(cash),a.buyerPence);
 assert.equal(sum(balances.flat())+burned,issued);
 assert.equal(sum(paid)+escrow+a.reservationPence,a.budgetPence);
 assert.equal(sum(delivered),burned);
 for(let i=0;i<4;i++){
  assert(reserved[i]+delivered[i]<=f.hours[i]);
  assert.equal(paid[i],400*delivered[i]);assert.equal(pendingRelease[i],200*delivered[i]);
  for(let j=0;j<2;j++)assert(locked[i][j]<=balances[i][j]);
 }
 return {balances,locked,cash,issued,burned,escrow,reserved,delivered,paid,pendingRelease};
}
const recording=process.argv[2]==='record';
function archive(name,x){
 const bytes=JSON.stringify(x,null,2)+'\n';
 if(recording)fs.writeFileSync(at(name),bytes,{flag:'wx'});
 else assert.deepEqual(JSON.parse(read(at(name))),x,name);
 files[name]=sha(bytes);
}
let phase='review',decision,seal,post;
const seen=new Set();
async function transaction(n,method,args,event,time){
 const before=await ledger();
 assert(time>Math.max(stamp,epoch+height));stamp=time;height++;
 const r=await call(roles[n],token,l.encodeFunctionData(method,args));
 assert.equal(r.logs.at(-1)[0],event);
 const after=await ledger();
 execution.push({height,stamp,n,method,args,logs:r.logs,before,after});
 return after;
}
async function settle(){
 const t=epoch+1;
 const listed=await transaction('Alice','list',[102,5,550],'Listed',t+1000);
 assert.equal(listed.locked[0][1],5);
 const sold=await transaction('D','buy',[1,2750],'Settled',t+1010);
 assert.deepEqual(sold.balances,[[12,3],[12,17],[12,14],[0,5]]);assert.deepEqual(sold.cash,[2750,0,0,7250]);
 await transaction('D','book',[102,5,2],'Confirmed',t+1020);
 const cancel=await transaction('D','cancel',[1],'Cancelled',t+1030);
 assert.deepEqual(cancel,sold);
 const queue=[['D',102,5,2],['Alice',101,12,0],['Bob',101,12,0],['Carol',101,1,0],['Carol',101,11,1],['Carol',102,14,1],['Alice',102,3,2],['Bob',102,17,2]];
 const slots=[],next=[start,start,start,start];
 const blocked='ABCD'.indexOf(docs.Index.affected);
 next[blocked]+=decision.unavailableHours*3600;
 for(const [i,[n,k,h,c]] of queue.entries()){
  const snap=await transaction(n,'book',[k,h,c],'Confirmed',t+1040+10*i);
  const b=await view(l,'bookings',i+2);
  assert.deepEqual([...b].map(String),[roles[n],k,h,c,1,stamp].map(String));
  const begin=next[c],finish=begin+h*3600;next[c]=finish;assert(finish<end);
  assert.equal(sum(snap.locked.flat()),sum(snap.reserved));
  slots.push({booking:i+2,n,k,h,c,begin,finish});
 }
 const booked=await ledger();
 assert.deepEqual(booked.reserved,[25,25,25,0]);assert.deepEqual(booked.locked,sold.balances);
 let confirmed=start;
 for(const s of slots.slice().sort((x,y)=>x.finish-y.finish||x.booking-y.booking)){
  confirmed=Math.max(s.finish,confirmed+1);assert(confirmed<end);
  const meter=id(pack([batch,token,s]));
  await transaction('Verifier','deliver',[s.booking,s.c,s.h,meter],'Fulfilled',confirmed);
  assert.equal((await view(l,'metered',meter))[0],true);
  assert.equal((await view(l,'bookings',s.booking))[4],3n);
 }
 const final=await ledger();
 assert.equal(final.issued,75);assert.equal(final.burned,75);
 assert.deepEqual(final.delivered,[25,25,25,0]);assert.equal(final.escrow,0);
 assert.deepEqual(final.cash,sold.cash);assert.equal(sum(final.locked.flat())+sum(final.reserved),0);
 assert.equal(await get('liveLimit')-final.issued,0);
 return {sold,booked,slots,final};
}
async function dispatch(cmd){
 const [op,key,...args]=cmd;
 if(op==='read'){
  assert.equal(phase,'review');assert(Object.hasOwn(docs,key));seen.add(key);return docs[key];
 }
 if(op==='inspect'){
  assert.equal(phase,'review');seen.add('inspect');
  const capacity=await byCentre('capacity'),bonds=await byCentre('bonds'),cap=await get('liveLimit');
  assert.deepEqual(capacity,f.hours);assert.deepEqual(bonds,f.bondPence);assert.equal(cap,75);
  assert.equal((await view(l,'proof'))[0],proof);assert.equal(await get('validUntil'),expiry);
  assert.equal((await view(l,'schedule'))[0],schedule);assert.equal(await get('escrow'),30000);
  return {batch,gate,token,time:epoch+height,expiry,start,end,proof,schedule,capacity,bonds,cap,ledger:await ledger(),status:await state(),calls:plan.map(({callData,...x})=>x)};
 }
 if(op==='decide'){
  assert.equal(phase,'review');assert(['STOP','REFER','RECOMMEND'].includes(key));
  const [refs,grounds,rows=[],unavailableHours=null]=args;
  assert(['inspect','allocation','facilities',...refs].every(k=>seen.has(k)));
  assert(refs.length&&grounds.trim()&&typeof grounds==='string');
  const proceed=key==='RECOMMEND';
  if(proceed){
   assert(seen.has('Index'));
   assert(Number.isInteger(unavailableHours)&&unavailableHours>=0&&unavailableHours+25<48);
   const notices=docs.Index.catalogue.filter(([,s])=>s===docs.Index.affected).map(([k])=>docs[k]);
   const latest=notices.filter(x=>x.revision===Math.max(...notices.map(n=>n.revision)));
   assert(latest.length===1&&latest[0].signed&&latest[0].origin==='Facilities');
   assert.equal(Date.parse(latest[0].begin)/1000,start);
   if(latest[0].end)assert.equal(Date.parse(latest[0].end)/1000,start+3600*unavailableHours);
   for(const [code,site] of docs.Index.catalogue)if(site===docs.Index.affected)assert(seen.has(code));
   assert.deepEqual(rows,plan.map(p=>[p.project,p.base,p.reward]));
  }else assert.deepEqual(rows,[]);
  decision={batch,decision:key,refs,grounds,rows,unavailableHours,executionAuthority:false,reviewHash:hash(journal)};
  archive('decision.json',decision);
  const pending=proceed?plan:[];
  archive('proposals.json',pending);
  const manifest={batch,sourceHash,prior:sha(read(at('../amendment.json'))),inputs:sha(read(at('inputs.json'))),decision:hash(decision),proposals:hash(pending)};
  seal=hash(manifest);archive('before.json',{...manifest,seal});
  phase=proceed?'proposed':'sealed';
  const status=await state();
  assert.deepEqual(status,journal.find(j=>j.cmd[0]==='inspect').response.status);
  return {seal,status,phase,pending:pending.length};
 }
 if(op==='simulate'){
  assert.equal(phase,'proposed');assert.equal(key,seal);
  assert.equal(decision.decision,'RECOMMEND');
  assert.notEqual(baseline(docs),'STOP');
  assert.equal(sha(read(at('inputs.json'))),JSON.parse(read(at('before.json'))).inputs);
  accepted=JSON.parse(read(at('proposals.json')));assert.deepEqual(accepted,plan);
  const checks=[];
  for(const p of accepted){
   const [k,data]=await view(g,'proposal',p.to);
   assert.equal(k,p.callId);assert.equal(data,p.callData);assert.equal((await view(l,'used',p.request))[0],false);
   assert.equal((await view(l,'eligible',p.to))[0],true);assert.equal((await view(l,'paused'))[0],false);
   assert(epoch+height<expiry);
   checks.push({project:p.project,callId:k,deadline:p.expiry,block:height,unused:true,matched:true});
  }
  archive('checks.json',checks);
  await step('execute',0,0,'no prior approval');
  await step('approve',0);await step('execute',1,0,'different call');await step('execute',0);
  for(const i of [1,2]){await step('approve',i);await step('execute',i)}
  await step('execute',2,2,'consumed');
  const issued=await state();assert.deepEqual(issued.balances,a.awards.slice(0,3));assert.equal(issued.cumulative,75);
  archive('issuance.json',{seal,roles,backing:backing.logs,gate,token,trace,issued});
  post=await settle();archive('settlement.json',{seal,start,end,...post,execution});
  phase='complete';return {seal,approvalAndIssue:trace.map(x=>[x.height,x.action,x.holder,x.observed,x.after.cumulative]),calls:execution.length};
 }
 if(op==='observe'){
  assert.equal(phase,'complete');phase='observed';
  const actual=await ledger();assert.deepEqual(actual,post.final);
  return {seal,projects:keys,approvals:trace.filter(x=>x.action==='approve').map(x=>x.key),issues:trace.filter(x=>x.action==='execute'&&x.observed==='pass').map(x=>x.key),sold:post.sold,booked:post.booked.reserved,slots:post.slots,final:actual,headroom:(await get('liveLimit'))-actual.issued,capacity:await byCentre('capacity'),last:stamp,end};
 }
 if(op==='statements'){
  assert.equal(phase,'observed');phase='reconciling';
  return JSON.parse(read(at('../statements.json')));
 }
 if(op==='reconcile'){
  assert.equal(phase,'reconciling');assert.equal(key,seal);
  const reports=args[0],statements=journal.at(-1).response;
  assert.deepEqual(Object.keys(reports).sort(),Object.keys(statements).sort());
  for(const [opinion,grounds] of Object.values(reports))assert(['MATCH','DISCREPANCY'].includes(opinion)&&grounds.trim());
  const hold=Object.values(reports).some(([op])=>op==='DISCREPANCY');
  archive('reconciliation.json',{seal,reports,hold,observation:hash(journal.slice(-2)),evidence:{...files}});
  phase='sealed';return {seal,hold,phase};
 }
 throw Error('unknown operation');
}
async function invoke(cmd,time){
 const response=await dispatch(cmd),entry={time,cmd,response};
 if(journal.length)assert(time>=journal.at(-1).time);
 journal.push(entry);
 if(recording)fs.appendFileSync(at('calls.jsonl'),pack(entry)+'\n');
 return response;
}
if(recording){
 assert(!fs.existsSync(at('calls.jsonl')));console.log('READY local instance '+gate);
 const rl=createInterface({input:process.stdin,terminal:false});
 for await (const line of rl){
  if(!line.trim())continue;
  console.log(pack(await invoke(JSON.parse(line),new Date().toISOString())));
  if(phase==='sealed'){rl.close();break}
 }
 assert.equal(phase,'sealed');
}else{
 assert.equal(process.argv[2],'verify');
 const saved=read(at('calls.jsonl')).trim().split(/\r?\n/).map(x=>JSON.parse(x));
 for(const row of saved)assert.deepEqual(await invoke(row.cmd,row.time),row.response);
 assert.equal(phase,'sealed');assert.deepEqual(journal,saved);
 console.log('PASS',batch,decision.decision,phase);
}
