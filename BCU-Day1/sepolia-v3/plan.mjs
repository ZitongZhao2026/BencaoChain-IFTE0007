import fs from 'node:fs';
import assert from 'node:assert/strict';
import {isDeepStrictEqual as same} from 'node:util';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import solc from 'solc';
import {AbiCoder,Interface,ZeroAddress,getAddress,getCreateAddress,id,keccak256,toBeHex,concat,zeroPadValue} from 'ethers';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
export const read=f=>JSON.parse(fs.readFileSync(f));
export const sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export const save=(f,o)=>fs.writeFileSync(f,typeof o==='string'?o:JSON.stringify(o,null,2)+'\n',{flag:'wx',mode:0o600});
export function must(x,reason){if(!x)throw Error(reason);}
export const sec=t=>Date.parse(t)/1000;
export const b=read('batch.json'),a=read('backing.json'),notice=read('../inputs/M-17.json');
export const roleKeys=['nct','verifier','alice','chen','david','bob'];
const old=read('../inputs/sepolia-roles.json'),history=read('../evidence/local-deployment.json');
const oldRun=read('../lifecycle/runs/2026-12-19T21-25-15-249Z/results.json');
const mockAddress=n=>getAddress(id('LOCAL_ONLY_G1_03/'+n).slice(-40).padStart(42,'0').replace(/^00/,'0x'));
export const local={chainId:31337,...Object.fromEntries(roleKeys.map(k=>[k,mockAddress(k)]))};
const denied=[history.issuer,history.verifier,...history.recipients,history.target,
  ...Object.values(oldRun.simulatedAddresses.actors),oldRun.simulatedAddresses.target,...roleKeys.map(k=>local[k])].map(getAddress);
export function roles(cfg,lab=false){
  must(cfg.chainId===(lab?31337:11155111),'wrong network');
  if(lab)must(same(cfg,local),'fixture roles');
  const seen=new Set(),missing=[],addresses={};
  for(const k of roleKeys){
    if(cfg[k]==null){missing.push(k);continue;}
    must(/^0x[0-9a-fA-F]{40}$/.test(cfg[k]),'address format');
    const addr=getAddress(cfg[k]);
    must(addr!==ZeroAddress && !seen.has(addr),'zero or reused role');
    must(lab || !denied.includes(addr),'local identity');
    if(k==='nct' && !lab)must(addr===getAddress(old.nct),'unconfirmed NCT');
    seen.add(addr);addresses[k]=addr;
  }
  return {chainId:cfg.chainId,addresses,missing,complete:!missing.length,controlVerified:false,authority:false};
}
export const ends=['tradeEnd','cancelEnd','bookEnd','deliveryEnd'].map(k=>sec(b[k]));
export function evidence(batch=b,back=a,m=notice){
  must(batch.synthetic===true && back.synthetic===true && back.batch===batch.batch && back.version===1,'batch');
  const times=['tradeEnd','cancelEnd','bookEnd','deliveryEnd'].map(k=>sec(batch[k]));
  must(times.every((t,i)=>Number.isSafeInteger(t) && t>(i?times[i-1]:sec(back.asOf))) &&
    sec(batch.preparedUTC)<=sec(back.asOf) && sec(batch.issuanceCutoff)===times[0] &&
    sec(back.expires)===times[2] && sec(back.qualifiedFrom)===times[2] && sec(back.qualifiedUntil)===times[3],'windows');
  must(back.bulletin==='M-17' && m?.synthetic===true && m.centre==='B' && sec(m.issuedAt)<=sec(back.asOf)
    && sec(m.starts)<sec(m.ends) && (sec(m.ends)<=times[2] || sec(m.starts)>=times[3]),'maintenance conflict');
  must(same(batch.awards,[[12,8],[12,14],[12,17],[0,0]]) && same(batch.holderOrder,roleKeys.slice(2)) &&
    same(batch.ids,[101,102]) && batch.buyerCash===10000,'allocation');
  must(same(back.centres,['A','B','C','D']) && back.bondPerHour===200 && back.usePerHour===400 &&
    back.hours.length===4 && back.bondPence.length===4 &&
    [...back.hours,...back.bondPence,back.escrowPence].every(v=>Number.isSafeInteger(v)&&v>=0) &&
    back.hours.every(v=>v<=25 && v*3600<=times[3]-times[2]),'capacity inputs');
  const qualified=back.hours.map((h,i)=>Math.min(h,Math.floor(back.bondPence[i]/200)));
  const reserve=Math.max(...qualified),available=qualified.reduce((s,x)=>s+x,0)-reserve;
  const funded=Math.floor(back.escrowPence/400),limit=Math.min(75,available,funded);
  must(limit===75 && back.escrowPence===30000 && back.capacityFeePence===10000 &&
    same(back.bondPence,[5000,5000,5000,5000]),'backing');
  return {qualified,reserve,available,funded,limit};
}
const spec={language:'Solidity',sources:{'Lifecycle.sol':{content:fs.readFileSync('../lifecycle/Lifecycle.sol','utf8')}},
  settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'':['ast'],'*':['abi','evm.bytecode.object','evm.deployedBytecode']}}}};
const output=JSON.parse(solc.compile(JSON.stringify(spec),{import:n=>({contents:fs.readFileSync('../node_modules/'+n,'utf8')})}));
assert(!output.errors?.some(e=>e.severity==='error'));
const compiled=output.contracts['Lifecycle.sol'].Lifecycle;
export const abi=compiled.abi,iface=new Interface(abi),bytecode='0x'+compiled.evm.bytecode.object;
const rt=compiled.evm.deployedBytecode;
const variables=output.sources['Lifecycle.sol'].ast.nodes.find(n=>n.name==='Lifecycle').nodes;
const slots=Object.entries(rt.immutableReferences).map(([i,refs])=>[variables.find(n=>n.id===Number(i)).name,refs]);
export const build={name:'Lifecycle',compiler:solc.version(),optimizer:spec.settings.optimizer,evm:'shanghai',
  creationHash:keccak256(bytecode),runtimeBytes:rt.object.length/2,immutables:slots.map(([k])=>k),constructorTypes:iface.deploy.inputs.map(x=>x.type),
  functions:Object.fromEntries(['attest','issue'].map(f=>[f,iface.getFunction(f).format()])),events:['Evidence','Issued','TransferSingle'].map(f=>iface.getEvent(f).format())};
must(build.creationHash===oldRun.build.coreBytecode && build.runtimeBytes<=24576,'unexpected build');
function runtime(r,schedule){
  const fields={issuer:r.nct,verifier:r.verifier,schedule,tradeEnd:ends[0],cancelEnd:ends[1],bookEnd:ends[2],deliveryEnd:ends[3]};
  const out=Buffer.from(rt.object,'hex');
  for(const [key,refs] of slots){
    const v=fields[key];
    for(const {length,start} of refs)Buffer.from(zeroPadValue(typeof v==='number'?toBeHex(v):v,length).slice(2),'hex').copy(out,start);
  }
  return '0x'+out.toString('hex');
}
const encoder=AbiCoder.defaultAbiCoder();
export const digest=(types,values)=>keccak256(encoder.encode(types,values));
export const callHash=t=>digest(['string','uint256','address','address','uint256','bytes'],
  ['BCU/G1-03/'+t.stage,t.chainId,t.from,t.to??ZeroAddress,t.value,t.data]);
export function plan(cfg,nonce,lab=false){
  const info=roles(cfg,lab);
  must(info.complete,'missing roles');
  must(Number.isSafeInteger(nonce)&&nonce>=0,'deployment nonce');
  const coverage=evidence(),r=info.addresses,chainId=cfg.chainId;
  const target=getCreateAddress({from:r.nct,nonce});
  must(!Object.values(r).includes(target),'contract role collision');
  const holders=b.holderOrder.map(k=>r[k]),fileHash=f=>keccak256(fs.readFileSync(f));
  const schedule=digest(['string','uint256','address[6]','bytes32'],['BCU/schedule/G1-03',chainId,roleKeys.map(k=>r[k]),fileHash('batch.json')]);
  const proof=digest(['string','uint256','address','bytes32','bytes32','bytes32'],
    ['BCU/backing/G1-03',chainId,target,schedule,fileHash('backing.json'),fileHash('../inputs/M-17.json')]);
  const request=digest(['string','uint256','address','address','bytes32'],['BCU/G1-03/Alice/01',chainId,target,r.alice,proof]);
  const ctor=[r.nct,r.verifier,holders,schedule,ends,b.buyerCash];
  const deploy=concat([bytecode,iface.encodeDeploy(ctor)]);
  const attest=iface.encodeFunctionData('attest',[a.hours,a.bondPence,a.escrowPence,proof,sec(a.expires)]);
  const issue=iface.encodeFunctionData('issue',[r.alice,12,8,request,schedule,proof,1,sec(b.issuanceCutoff)]);
  const calls={};
  for(const [stage,data] of Object.entries({deploy,attest,issue})){
    const t={stage,chainId,from:stage==='attest'?r.verifier:r.nct,to:stage==='deploy'?null:target,value:'0',data};
    calls[stage]={...t,digest:callHash(t)};
  }
  return {mode:lab?'LOCAL_SIMULATION_ONLY':'UNSIGNED_REVIEW_ONLY',chainId,r,nonce,target,ctor,schedule,proof,request,coverage,
    runtimeHash:keccak256(runtime(r,schedule)),calls,executionAuthorized:false};
}
export function freshness(now){
  must(Number.isSafeInteger(now) && now>=sec(a.asOf) && now<sec(b.issuanceCutoff),'batch window');
  for(const [f,h] of Object.entries({
    'batch.json':'d434528f2bf589f755beefc17eebb49b04bf52500b2cadec3ba3ca1da5b885c6',
    'backing.json':'3ed41389132ef73bb0b36c8a7a5fdcde659458feb38b2f14843deaadda9db937',
    '../inputs/M-17.json':'4891f7bef72b23b4f4d1377645762ba88ef2a463cb4440629923d95322fbe7ec'
  }))must(sha(f)===h,'unreviewed input '+f);
  return evidence();
}
