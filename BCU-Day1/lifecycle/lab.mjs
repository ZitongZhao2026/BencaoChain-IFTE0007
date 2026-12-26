import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import ganache from 'ganache';
import solc from 'solc';
import {getCreateAddress,AbiCoder,Interface,keccak256,id} from 'ethers';

process.chdir(fileURLToPath(new URL('.',import.meta.url)));
export const read=f=>JSON.parse(fs.readFileSync(f));
export const sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
export const batch=read('batch.json');
const notice=read('../inputs/M-17.json');
export const sec=x=>Date.parse(x)/1000;
assert(batch.synthetic && batch.purpose==='ETH_CALL_ONLY' && batch.chainId===31337);
assert(notice.synthetic && notice.centre==='B' && sec(notice.starts)>=sec(batch.deliveryEnd));
assert(sec(batch.asOf)<=sec(batch.clock) && sec(batch.clock)<sec(batch.proofEnd));
const settings={optimizer:{enabled:true,runs:200},evmVersion:'shanghai',
  outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object']}}};
const spec={language:'Solidity',sources:{'Simulation.sol':{content:fs.readFileSync('Simulation.sol','utf8')}},settings};
const compiled=JSON.parse(solc.compile(JSON.stringify(spec),{import:name=>({
  contents:fs.readFileSync(name.startsWith('@')?'../node_modules/'+name:name,'utf8')
})}));
for(const e of compiled.errors??[]) if(e.severity==='error') throw Error(e.formattedMessage);
const scenario=compiled.contracts['Simulation.sol'].Scenario;
const core=compiled.contracts['Lifecycle.sol'].Lifecycle;
export const build={compiler:solc.version(),evm:settings.evmVersion,optimizer:settings.optimizer,
  runtimeBytes:core.evm.deployedBytecode.object.length/2,scenarioInitBytes:scenario.evm.bytecode.object.length/2,
  coreBytecode:keccak256('0x'+core.evm.bytecode.object),warnings:(compiled.errors??[]).map(x=>x.formattedMessage)};
assert(build.runtimeBytes<=24576);
export const token=new Interface(core.abi);
const harness=new Interface(scenario.abi);
const abi=AbiCoder.defaultAbiCoder();
const from='0x000000000000000000000000000000000000aAaa'.toLowerCase();
// Ganache 7.9.2 uses nonce 1 for this eth_call creation. Assert the returned addresses on every run.
export const runner=getCreateAddress({from,nonce:1});
const created=nonce=>getCreateAddress({from:runner,nonce});
export const names=['NCT','Verifier','Alice','Chen','David','Bob','Outsider'];
export const actors=Object.fromEntries(names.map((n,i)=>[n,created(i+1)]));
export const target=created(8);
export const schedule=id(JSON.stringify({batch:batch.batch,awards:batch.awards,actors}));
export const proof=keccak256(fs.readFileSync('batch.json'));
export const ends=['tradeEnd','cancelEnd','bookEnd','deliveryEnd'].map(k=>sec(batch[k]));
export function intent(who,data,to=target,chainId=31337){
  return keccak256(abi.encode(['string','uint256','address','address','uint256','bytes'],
    ['SIM_ONLY',chainId,actors[who],to,0,data]));
}
const keys=['limit','cumulative','burned','escrow','lots','bookings','paused'];
for(let i=0;i<4;i++){
  const n=names[i+2],p=batch.centres[i];
  keys.push(...['Base','Reward','lockedBase','lockedReward','cash','claimed'].map(x=>n+'.'+x),
    ...['capacity','reserved','delivered','paid','bond','pending'].map(x=>p+'.'+x));
}
keys.push('lot1Open','booking1State','booking2State');
function unpack(hex){
  const b=Buffer.from(hex.slice(2),'hex');
  assert.equal(b.length,keys.length*2);
  return Object.fromEntries(keys.map((k,i)=>[k,b.readUInt16BE(2*i)]));
}
export function start(){
  const p=ganache.provider({logging:{quiet:true},wallet:{totalAccounts:0},
    chain:{chainId:31337,networkId:31337,hardfork:'shanghai',time:new Date(batch.clock)}});
  const methods={};
  async function rpc(method,params=[]){
    assert(['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_getTransactionCount','eth_call'].includes(method));
    methods[method]=(methods[method]??0)+1;
    return p.request({method,params});
  }
  async function tip(){
    assert.equal(Number(await rpc('eth_chainId')),31337);
    const b=await rpc('eth_getBlockByNumber',['latest',false]);
    assert.equal(Number(b.timestamp),sec(batch.clock));
    assert.equal(b.transactions.length,0);
    for(const a of [runner,target,...Object.values(actors)]) assert.equal(await rpc('eth_getCode',[a,'latest']),'0x');
    assert.equal(Number(await rpc('eth_getTransactionCount',[from,'latest'])),0);
    return {height:Number(b.number),hash:b.hash,stateRoot:b.stateRoot,transactions:b.transactions.length,
      runnerAndActorsAndTokenHaveNoCode:true,callerNonce:0};
  }
  async function execute(steps){
    const args=steps.map(s=>[names.indexOf(s.who),s.at,s.data,s.fixture,s.refuse??false]);
    const data='0x'+scenario.evm.bytecode.object+harness.encodeDeploy([schedule,ends,batch.mockBobCash,args]).slice(2);
    assert((data.length-2)/2<=49152,'Shanghai initcode length');
    const raw=await rpc('eth_call',[{from,data,gas:'0x2faf080'},'latest']);
    const [observedRunner,first,contract,initial,output]=abi.decode(['address','address','address','bytes','tuple(bool ok,bytes output,bytes snapshot)[]'],raw);
    assert.deepEqual([observedRunner,first,contract],[runner,actors.NCT,target]);
    assert.equal(output.length,steps.length);
    return {initHash:keccak256(data),raw,initial:unpack(initial),steps:output.map((r,i)=>{
      if(!r.ok)assert.equal(r.output.slice(0,10),'0x08c379a0','explicit Error(string) required');
      const actual=r.ok?'OK':abi.decode(['string'],'0x'+r.output.slice(10))[0];
      return {...steps[i],actual,returnData:r.output,state:unpack(r.snapshot)};
    })};
  }
  return {methods,tip,execute,close:()=>p.disconnect()};
}
