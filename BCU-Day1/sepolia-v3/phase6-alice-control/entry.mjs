// Offline pre-signing entry. No provider, transport, key or transaction signer.
import fs from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';
import {verifyTypedData,TypedDataEncoder,isHexString,ZeroHash,id} from 'ethers';
import {plan,read,sha,local,callHash,freshness,sec,b,a,iface,must} from '../plan.mjs';
import {compare} from '../states.mjs';
import {commit,slot} from './once.mjs';
const root='phase6-alice-review-20261223T2202Z/';
const rejected='phase6-alice-rejected-20261223T2157Z/';
const review='phase6-alice-parameters-reviewed-20261223T223147Z/review.json';
const proposalHash='86e6aab5e9e10f53251db7dda03ab02b9e7499812058c56c671dc3293e4503c1';
const cancelled='354b518c92998b7e124ff493709090aaf59fbe4bd48b89f5b3ae86b303c1cb41';
const cutoff=sec(b.issuanceCutoff);
const reviewOnly=Symbol('unsigned review only');
const action='AUTHORISE ONE NCT HUMAN HANDOFF FOR ALICE 12 BASE 8 REWARD AFTER PRIOR CANCELLATION';
const providers=['publicnode','drpc','tenderly'];
const keys=(o,names)=>must(o && same(Object.keys(o).sort(),names.split(' ').sort()),'unexpected fields');
const uint=s=>{must(typeof s==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(s),'wei');return BigInt(s)};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const hash=v=>isHexString(v,32)&&v!==ZeroHash;
const timestamp=()=>Math.floor(Date.now()/1000);
function pinned(){
  must(sha(root+'proposal.json')===proposalHash && sha(rejected+'SHA256SUMS')===cancelled &&
    sha(review)==='81b2bb9faa87a6c35fad6c81197677ec3a251b94a0846ec449d82fcbc223a9f7','archive');
  for(const row of fs.readFileSync(rejected+'SHA256SUMS','utf8').trim().split('\n')){
    const [h,name]=row.split('  ');
    must(sha(rejected+name)===h,'cancellation evidence');
  }
  const q=read(root+'proposal.json');
  for(const f of q.sourceEvidence)must(sha(f.path)===f.sha256,'changed evidence');
  const p=plan(read('verified-roles/2026-12-20/roles.json'),
    read('deploy-20261220-2340/receipt-a5465443/verified.json').nonceBefore);
  must(p.calls.issue.digest===q.callDigest && p.calls.issue.data===q.calldata &&
    p.runtimeHash===q.runtimeHash && p.request===q.request && p.target===q.contract,'proposal');
  return p;
}
function scope(p){return {chainId:p.chainId,contract:p.target,request:p.request}}
const types={AliceIssue:[
  ['action','string'],['issuer','address'],['recipient','address'],['base101','uint256'],['reward102','uint256'],
  ['request','bytes32'],['callDigest','bytes32'],['proof','bytes32'],['version','uint256'],
  ['deadline','uint256'],['priorCancellation','bytes32'],['blockNumber','uint256'],['blockHash','bytes32'],
  ['observations','bytes32'],['nonce','uint256'],['valueWei','uint256'],['gasLimit','uint256'],['maxFeePerGas','uint256'],
  ['maxPriorityFeePerGas','uint256'],['maxCostWei','uint256'],['approvedAt','uint256'],['expires','uint256']
].map(([name,type])=>({name,type}))};
function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
  return value;
}
function typed(p,x){
  const {tx,decision:d}=x;
  const domain={name:'BencaoChain Alice human handoff',version:'1',chainId:p.chainId,verifyingContract:p.target};
  const message={action,issuer:p.r.nct,recipient:p.r.alice,base101:12,reward102:8,request:p.request,
    callDigest:callHash(p.calls.issue),proof:p.proof,version:1,deadline:cutoff,
    priorCancellation:p.chainId===31337?id('LAB cancellation'):'0x'+cancelled,
    blockNumber:d.blockNumber,blockHash:d.blockHash,observations:id(JSON.stringify(canonical(x.nodes))),nonce:tx.nonce,valueWei:0,gasLimit:tx.gasLimit,
    maxFeePerGas:tx.maxFeePerGas,maxPriorityFeePerGas:tx.maxPriorityFeePerGas,
    maxCostWei:d.maxCostWei,approvedAt:d.approvedAt,expires:d.expires};
  return {domain,types,message};
}
function timing(d,now){
  freshness(now);
  must(integer(d.approvedAt)&&integer(d.expires)&&d.approvedAt<=now && now<d.expires &&
    d.expires<=cutoff && d.expires-d.approvedAt<=120 && now<sec(a.expires),'approval window');
}
function validate(p,x,now,fixtureDigest){
  const lab=p.chainId===31337;
  const d=x?.decision;
  must(d?.kind===(lab?'LAB_ONLY':'NCT_EIP712') && d.action===action,'independent approval required');
  keys(x,'decision tx nodes signer');
  keys(d,'kind action approvedAt expires blockNumber blockHash maxCostWei signature');
  timing(d,now);
  must(integer(d.blockNumber)&&hash(d.blockHash),'anchor');
  if(!lab)must(d.approvedAt>sec(read(review).recordedAtUTC) && d.blockNumber>read(root+'proposal.json').block,'old decision');
  const t=x.tx;
  keys(t,'chainId from to data value nonce gasLimit maxFeePerGas maxPriorityFeePerGas');
  must(x.signer===p.r.nct && t.from===p.r.nct,'signer');
  must(t.chainId===p.chainId && t.to===p.target && t.value==='0' &&
    t.data===p.calls.issue.data && iface.parseTransaction({data:t.data}).name==='issue','exact call');
  must(integer(t.nonce)&&integer(t.gasLimit)&&t.gasLimit>0,'transaction bounds');
  const price=uint(t.maxFeePerGas),tip=uint(t.maxPriorityFeePerGas),cost=price*BigInt(t.gasLimit);
  must(price>0n && tip<=price && cost<=uint(d.maxCostWei),'fee cap');
  const {domain,types,message}=typed(p,x);
  const digest=TypedDataEncoder.hash(domain,types,message);
  must(Array.isArray(x.nodes)&&x.nodes.length===3,'node count');
  const first=x.nodes[0];
  for(const [i,n] of x.nodes.entries()){
    keys(n,'provider chainId number hash timestamp observedAt state fixed latest pending nonce pendingNonce balanceWei estimate baseFeePerGas callDigest');
    must(n.provider===providers[i] && n.chainId===p.chainId && n.number===d.blockNumber &&
      n.hash===d.blockHash && n.timestamp===first.timestamp && n.callDigest===message.callDigest,'node identity');
    must(integer(n.timestamp)&&integer(n.observedAt)&&n.timestamp<=n.observedAt &&
      n.observedAt<=d.approvedAt && d.approvedAt<=now && now-n.timestamp<=120 &&
      now-n.observedAt<=30,'stale observation');
    must(n.fixed==='pass'&&n.latest==='pass'&&n.pending==='pass','simulation');
    must(t.nonce===n.nonce && n.pendingNonce===t.nonce,'nonce');
    must(n.estimate===first.estimate && integer(n.estimate)&&n.estimate>0 && n.estimate<=t.gasLimit &&
      n.balanceWei===first.balanceWei && uint(n.balanceWei)>=cost && n.baseFeePerGas===first.baseFeePerGas &&
      uint(n.baseFeePerGas)+tip<=price,'gas or balance');
    compare(p,'attest',n.state);
  }
  if(fixtureDigest===reviewOnly){
    must(!lab && d.signature===null,'unsigned only');
    return structuredClone({domain,types,message,digest,executionAuthorized:false});
  }
  if(lab){
    must(d.signature===null && digest===fixtureDigest,'lab approval mismatch');
  }else{
    must(isHexString(d.signature,65),'NCT signature required');
    let recovered;
    try{recovered=verifyTypedData(domain,types,message,d.signature)}catch{}
    must(recovered===p.r.nct,'NCT identity');
  }
  return digest;
}
function enter(p,json,handoff,clock,dir,fixtureDigest){
  // Only plain decoded data. No functions or caller-supplied transaction extensions.
  must(typeof json==='string'&&typeof handoff==='function','input');
  const x=JSON.parse(json),key=scope(p);
  const checkedAt=clock();
  const digest=validate(p,x,checkedAt,fixtureDigest);
  commit(key,{state:'RESERVED',approvalDigest:digest,at:checkedAt,callDigest:p.calls.issue.digest},dir);
  // Recheck after durable I/O. A timeout here permanently holds this request.
  const finalAt=clock();
  must(finalAt>=checkedAt,'clock rollback');
  validate(p,x,finalAt,fixtureDigest);
  return handoff(Object.freeze({...x.tx}));
}
// The human review surface can only obtain an unsigned description, never a handoff.
export function describeAlice(json){
  const p=pinned(),x=JSON.parse(json);
  must(inspectHold().status==='HELD_AFTER_CANCELLATION','terminal');
  return validate(p,x,timestamp(),reviewOnly);
}
// Sole Sepolia entry. No caller-selected verifier, plan, store, chain or clock.
export function enterAlice(json,humanHandoff){return enter(pinned(),json,humanHandoff,timestamp)}
export function stopAlice(){commit(scope(pinned()),{state:'REVOKED',at:timestamp()})}
export function inspectHold(){
  const p=pinned(),{file}=slot(scope(p));
  let status='TERMINAL_OR_UNCERTAIN';
  try{fs.lstatSync(file)}catch(e){if(e.code==='ENOENT')status='HELD_AFTER_CANCELLATION'}
  return {request:p.request,callDigest:p.calls.issue.digest,status,executionAuthorized:false};
}
// Explicit, disjoint test boundary. Cannot select Sepolia or reuse its store.
export function laboratory(dir,clock,original){
  const p=plan(local,3,true);
  must(p.chainId===31337,'lab only');
  const {domain,types,message}=typed(p,original);
  const digest=TypedDataEncoder.hash(domain,types,message);
  return {enter:(json,f)=>enter(p,json,f,clock,dir,digest),
    stop:()=>commit(scope(p),{state:'REVOKED',at:clock()},dir)};
}
export const approvalAction=action;
