// In-memory Ganache only. Historical results supply the expected pre-issue state only.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import ganache from 'ganache';
import solc from 'solc';
import {AbiCoder,Interface,getAddress,hexlify,id,keccak256,toBeHex} from 'ethers';
import {batch,actors,build,names,token,runner,target,schedule,ends,intent,sec} from '../lifecycle/lab.mjs';
import {cases} from '../lifecycle/cases.mjs';
import {file,read,sha} from './io.mjs';
export const main=cases[0].steps;
export const request=id('G1-LAB-02/Alice/01');
const scenarioPath='../../lifecycle/runs/2026-12-19T21-25-15-249Z/results.json';
assert.equal(sha(scenarioPath),'bcf9980176c5f372cf05b847660a09ddba3cbcdf76cc1f15601e83e3579993cd');
const golden=read(scenarioPath);
export const baseline=golden.scenarios[0];
const keys=Object.keys(baseline.initial);
const abi=AbiCoder.defaultAbiCoder();
const from='0x000000000000000000000000000000000000aaaa';
const trusted={
  "build.json": "6a241372acadeaa1c4a477e9475a2742283bec5601c9961fa9d9f568f4784ea9",
  "inputs/M-17.json": "4891f7bef72b23b4f4d1377645762ba88ef2a463cb4440629923d95322fbe7ec",
  "lifecycle/Lifecycle.sol": "ff6b13e2e0721db30b805d1fc74be31927a73a030d2098b260c6b56e191475d6",
  "lifecycle/Simulation.sol": "c9a283e42eb6e7aa0f7906bb56a0e6d4d9b20f6f8fcec249186e2e54a998f454",
  "lifecycle/batch.json": "102baae0babb4c2f5f34b4791e340c00a5d8891ef3df2777809081949be51634",
  "lifecycle/cases.mjs": "936048867ccb30dd1831a858b47c9edaa91c8d2309280dc8b31dd5921edf2cde",
  "lifecycle/lab.mjs": "2582f066ba43ce925fb27036d7e965474f6b8fbdd2c9fc926143d5b4b130193c",
  "maintenance.mjs": "b3cf4935353664222143014fe77e8e5bb4dfda5da9b790b8072ebe64cf421f37"
};
for(const [name,hash] of Object.entries(trusted)) assert.equal(sha('../'+name),hash,name);
assert.deepEqual(build,read('../build.json'));
let artifact;
function compile(){
  const spec={language:'Solidity',sources:{'Simulation.sol':{content:fs.readFileSync(file('../lifecycle/Simulation.sol'),'utf8')}},
    settings:{optimizer:build.optimizer,evmVersion:build.evm,outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object']}}}};
  const out=JSON.parse(solc.compile(JSON.stringify(spec),{import:p=>({contents:fs.readFileSync(file((p.startsWith('@')?'../../node_modules/':'../lifecycle/')+p),'utf8')})}));
  assert.equal(keccak256('0x'+out.contracts['Lifecycle.sol'].Lifecycle.evm.bytecode.object),build.coreBytecode);
  return out.contracts['Simulation.sol'].Scenario;
}
function unpack(hex){
  const b=Buffer.from(hex.slice(2),'hex');
  assert.equal(b.length,keys.length*2);
  return Object.fromEntries(keys.map((k,i)=>[k,b.readUInt16BE(i*2)]));
}
function extract(d,chainId,calls,logs){
  const op=d.opcode.name;
  if(op!=='CALL' && !/^LOG[0-4]$/.test(op))return;
  const address=getAddress(hexlify(d.address)),word=n=>d.stack.at(-n);
  const mem=(i,j)=>hexlify(d.memory.subarray(Number(word(i)),Number(word(i)+word(j))));
  if(op==='CALL' && Object.values(actors).includes(address)){
    const to=getAddress(toBeHex(word(2),20));
    calls.push({chainId,from:address,to,value:word(3).toString(),data:mem(4,5)});
  } else if(op!=='CALL' && address===target){
    const topics=Array.from({length:Number(op.slice(-1))},(_,i)=>toBeHex(word(3+i),32));
    const data=mem(1,2);
    const decoded=token.parseLog({topics,data});
    logs.push({address,topics,data,event:decoded.name,args:Array.from(decoded.args,String)});
  }
}
export async function simulate(steps,trace=false){
  artifact??=compile();
  const args=steps.map(s=>[names.indexOf(s.who),s.at,s.data,s.fixture,false]);
  const data='0x'+artifact.evm.bytecode.object+new Interface(artifact.abi).encodeDeploy([schedule,ends,batch.mockBobCash,args]).slice(2);
  assert((data.length-2)/2<=49152);
  const provider=ganache.provider({logging:{quiet:true},wallet:{totalAccounts:0},chain:{chainId:31337,networkId:31337,hardfork:'shanghai',time:new Date(batch.clock)}});
  const rpcLog=[],calls=[],logs=[];
  async function rpc(method,params=[]){
    assert(['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_getTransactionCount','eth_call'].includes(method));
    rpcLog.push(method);
    return provider.request({method,params});
  }
  async function tip(){
    const b=await rpc('eth_getBlockByNumber',['latest',false]);
    assert.equal(Number(b.timestamp),sec(batch.clock));
    assert.equal(Number(b.number),0); assert.equal(b.transactions.length,0);
    for(const a of [runner,...Object.values(actors),target])assert.equal(await rpc('eth_getCode',[a,'latest']),'0x');
    assert.equal(Number(await rpc('eth_getTransactionCount',[from,'latest'])),0);
    return {height:0,hash:b.hash,stateRoot:b.stateRoot,callerNonce:0,transactions:0,noLabCode:true};
  }
  try{
    const chainId=Number(await rpc('eth_chainId'));
    assert.equal(chainId,31337);
    const before=await tip();
    let fault;
    if(trace)provider.on('ganache:vm:tx:step',({data:d})=>{
      try{extract(d,chainId,calls,logs);}catch(e){fault=e;}
    });
    const raw=await rpc('eth_call',[{from,data,gas:'0x2faf080'},'latest']);
    const after=await tip();
    if(fault)throw fault;
    assert.deepEqual(after,before);
    const [owner,issuer,contract,initial,rows]=abi.decode(['address','address','address','bytes','tuple(bool ok,bytes output,bytes snapshot)[]'],raw);
    assert.deepEqual([owner,issuer,contract,rows.length],[runner,actors.NCT,target,steps.length]);
    const results=rows.map(r=>({ok:r.ok,output:r.output,state:unpack(r.snapshot)}));
    return {chainId,contract,before,after,rpcLog,initHash:keccak256(data),raw,initial:unpack(initial),results,calls,logs};
  }finally{await provider.disconnect();}
}
export const queries=[['issuer'],['verifier'],['schedule'],['proof'],['validUntil'],['bookEnd'],['tradeEnd'],['cancelEnd'],['deliveryEnd'],
  ['eligible',actors.Alice],['award',actors.Alice],['used',request],['liveLimit'],['cumulative'],['paused']];
export function probe([fn,...args]){
  const data=token.encodeFunctionData(fn,args);
  return {who:'Outsider',at:sec(batch.clock),data,fixture:intent('Outsider',data)};
}
export async function inspect(){
  const run=await simulate([main[0],...queries.map(probe)]);
  const state=run.results[0].state;
  assert.deepEqual(state,baseline.steps[0].state);
  const view={chainId:run.chainId,contract:run.contract,state};
  queries.forEach(([fn],i)=>{
    const row=run.results[i+1];
    assert(row.ok);assert.deepEqual(row.state,state);
    const values=Array.from(token.decodeFunctionResult(fn,row.output),x=>typeof x==='bigint'?Number(x):x);
    view[fn]=values.length===1?values[0]:values;
  });
  return {run,view,queries};
}
