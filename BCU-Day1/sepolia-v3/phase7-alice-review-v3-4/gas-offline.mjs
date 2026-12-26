// In-process EVM only. No network, server, accounts, deploy, signing or state-changing RPC.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import solc from 'solc';
import ganache from 'ganache';
import {AbiCoder,concat,keccak256,toBeHex,toQuantity,dataLength} from 'ethers';
import {read,sha,iface} from '../plan.mjs';
import {queries,expected} from '../states.mjs';
import {checkSource,body} from '../phase7-alice-review-v3-3/policy.mjs';
import * as old from '../phase7-alice-review-v3-3/views.mjs';

import * as candidate from './views.mjs';
import {body as currentBody} from './policy.mjs';

const source='phase7-alice-review-v3-3/review-3aa39656cb89e2efb7234ce59afea583c2c686320a82bc9a066592535636a162/incomplete.json';
assert.equal(sha(source),'729131bc5ca674b1ab21d3c20e3cd5c38955a066c37a4cdff6613839b2a07ea8');
const {first}=read(source),{logs}=first;
const p=checkSource(first.start),abi=AbiCoder.defaultAbiCoder();
const archive=logs.publicnode.flatMap(g=>g.responses).sort((a,b)=>a.id-b.id);
assert.deepEqual(archive.map(x=>x.id),Array.from({length:88},(_,i)=>i+1));
const raw=archive.map(x=>x.result),code=raw[4],tag=raw[2].number;
assert.equal(keccak256(code),p.runtimeHash);
assert.equal(raw[2].hash,raw[87].hash);
assert.equal(raw[1].parentHash,raw[2].hash);
const failed=logs.tenderly.at(-1);
assert.equal(failed.responses.error.code,-32003);
const fees={gasLimit:737070,maxFeePerGas:'2000000000',maxPriorityFeePerGas:'1000000000',maxCostWei:'1474140000000000'};
const rest=body(p,fees,tag,9);
assert.deepEqual(logs.publicnode.flatMap(g=>g.requests).slice(4).map(q=>[q.method,...q.params]),rest);
const rows=queries(p),want=expected(p,'attest');
assert.equal(rows.length,71);
for(const [i,[key,fn]] of rows.entries()){
  const val=want[key];
  assert.equal(iface.encodeFunctionResult(fn,Array.isArray(val)?val:[val]),raw[14+i],key);
}

// Build a synthetic storage fixture from the known pre-issue state and compiled layout.
// Only nonzero getter slots are needed. Check every direct getter against the archive below.
const spec={language:'Solidity',sources:{'Lifecycle.sol':{content:fs.readFileSync('../lifecycle/Lifecycle.sol','utf8')}},
  settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'*':['storageLayout']}}}};
const out=JSON.parse(solc.compile(JSON.stringify(spec),{import:n=>({contents:fs.readFileSync('../node_modules/'+n,'utf8')})}));
const layout=out.contracts['Lifecycle.sol'].Lifecycle.storageLayout.storage;
const slot=name=>{
  const entry=layout.find(x=>x.label===name);
  assert.equal(entry.offset,0);
  return BigInt(entry.slot);
};
const state={};
function set(key,value){
  if(BigInt(value)!==0n)state[toBeHex(key,32)]=toBeHex(value,32);
}
for(const key of ['liveLimit','validUntil','proof','escrow'])set(slot(key),want[key]);
for(const [key,fn,args] of rows){
  if(['capacity','bonds'].includes(fn))set(slot(fn)+BigInt(args[0]),want[key]);
  if(['eligible','award','cash'].includes(fn)){
    const base=BigInt(keccak256(abi.encode(['address','uint256'],[args[0],slot(fn)])));
    const fields=fn==='award'?want[key]:[want[key]];
    fields.forEach((v,i)=>set(base+BigInt(i),BigInt(v)));
  }
}
const overrides={[p.target]:{code,state}};
const vm=ganache.provider({chain:{chainId:31337,hardfork:'shanghai'},wallet:{totalAccounts:0},logging:{quiet:true}});
const call=tx=>vm.request({method:'eth_call',params:[tx,'latest',overrides]});
async function measure(tx,expectedHex){
  // Find the first cap that yields the exact expected bytes, never accepting a truncated return.
  const ok=async gas=>{
    let value;
    try{value=await call({...tx,gas:toQuantity(gas)})}
    catch(e){
      // A short cap can also make a nested STATICCALL fail and the guard revert.
      // Ganache can report a deposit-size error at a low cap even for a short,
      // fixed-length return. Only classify it after the full cap returned the exact bytes.
      if(gas<cap && dataLength(expectedHex)<24576 &&
        /out of gas|code size to deposit exceeds maximum code size|transaction: revert$/i.test(e.message))return false;
      throw Error(JSON.stringify({gas,cap,bytes:dataLength(expectedHex),message:e.message,data:e.data}).slice(0,260));
    }
    if(value==='0x')return false;
    assert.equal(value,expectedHex);
    return true;
  };
  const cap=Number(tx.gas);
  assert(await ok(cap));
  let lo=0,hi=cap;
  while(hi-lo>1){
    const g=Math.floor((hi+lo)/2);
    if(await ok(g))hi=g;else lo=g;
  }
  return {inputBytes:dataLength(tx.data),outputBytes:dataLength(expectedHex),localMinimumGas:hi,cap};
}
const groups=mod=>mod.groupedBody(p,tag,rest).slice(mod.viewStart,mod.viewStart+mod.sizes.length);
const before=groups(old);
assert.deepEqual(before[0],[failed.requests[0].method,...failed.requests[0].params]);
const after=groups(candidate);
const results=[],packed=[];
assert.deepEqual(old.sizes,candidate.sizes);
assert.deepEqual(currentBody(p,fees,tag,9),rest);
for(const file of ['preflight.mjs','reader.mjs','policy.mjs','cadence.mjs']){
  assert.equal(sha('phase7-alice-review-v3-4/'+file),sha('phase7-alice-review-v3-3/'+file));
}
for(const file of ['decision.mjs','review.mjs']){
  const src=v=>fs.readFileSync('phase7-alice-review-v3-'+v+'/'+file,'utf8');
  assert.equal(src(4),src(3).replace('3.3','3.4'));
}
const wire=candidate.groupedBody(p,tag,rest);
assert.deepEqual(wire.slice(0,10),rest.slice(0,10));
assert.deepEqual(wire.slice(-3),rest.slice(-3));
try{
  for(const [i,[,tx]] of rest.slice(10,81).entries())assert.equal(await call(tx),raw[14+i],rows[i][0]);
  let start=0;
  for(const [i,size] of old.sizes.entries()){
    const values=raw.slice(14+start,14+start+size);
    const baseline=await measure(before[i][1],abi.encode(['bytes[]'],[values]));
    const [method,tx,at]=after[i];
    assert.equal(method,'eth_call');
    assert.equal(at,tag);
    assert.deepEqual(Object.keys(tx).sort(),['data','gas','value']);
    assert.equal(tx.value,'0x0');
    assert.equal(Number(tx.gas),4000000);
    const compact=await measure(tx,concat(values));
    assert(compact.localMinimumGas<baseline.localMinimumGas);
    packed.push(await call(tx));
    results.push({group:i+1,getters:size,baseline,compact});
    start+=size;
  }
  assert.equal(start,71);
  const wireValues=[...raw.slice(0,14),...packed,...raw.slice(85)];
  assert.deepEqual(candidate.expandValues(wireValues),raw);
  const short=wireValues.slice();
  short[15]=short[15].slice(0,-64);
  assert.throws(()=>candidate.expandValues(short),/missing getter/);
}finally{await vm.disconnect()}
console.log(JSON.stringify({
  scope:'Local eth_call cap search only. Not a new Sepolia observation or a transaction estimate.',
  source,sourceHeight:Number(tag),runtimeHash:p.runtimeHash,originalFirstPayloadMatched:true,
  remoteV33Error:failed.responses.error,remoteV34Result:null,
  model:{engine:'Ganache',chainId:31337,hardfork:'shanghai',compiler:solc.version(),
    storage:'Synthetic getter slots from expected pre-issue state, verified against archived PublicNode values',
    minimum:'Lowest local gas cap producing exact bytes by binary search. Not gas paid.'},
  results,checks:{directGetterMatches:71,reconstructedGetterMatches:71,truncationRejected:true,
    unchangedIssuanceParameters:fees,unchangedReaderPolicyAndCadence:true},
  executionAuthorized:false
},null,2));
