// Offline only. Read-only calls against ephemeral storage overrides. No unlocked account.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ganache from 'ganache';
import solc from 'solc';
import {keccak256,concat,toBeHex,Interface,id} from 'ethers';
import {clearWindow} from './maintenance.mjs';
import {read} from './agent-lab/io.mjs';
import {review} from './agent-lab/gate.mjs';
import {build,actors,batch,sec} from './lifecycle/lab.mjs';
const notice=read('../inputs/M-17.json');
const intervals=[
  ['ends at opening','2026-12-21T22:00:00Z',batch.bookEnd,true],
  ['starts at closing',batch.deliveryEnd,'2026-12-23T01:00:00Z',true],
  ['one second overlap','2026-12-21T22:00:00Z','2026-12-22T00:00:01Z',false],
  ['empty',batch.bookEnd,batch.bookEnd,false],
  ['invalid','2026-02-30T00:00:00Z',batch.bookEnd,false]
].map(([test,starts,ends,expected])=>{
  const actual=clearWindow(batch,{...notice,starts,ends});
  assert.equal(actual,expected); return {test,expected,actual};
});
const v=read('../../agent-lab/runs/2026-12-19T21-29-56-333Z/inspection.json').view;
const proposal=review({b:batch,m:notice,v},'Alice',12,8);
assert.equal(proposal.scope,'SIMULATION_ONLY');
// An invented clear period still cannot replace the authenticated original.
assert.throws(()=>review({b:batch,m:{...notice,starts:'2026-12-21T22:00:00Z',ends:batch.bookEnd},v},'Alice',12,8),/untrusted evidence/);
const spec={language:'Solidity',sources:{'Lifecycle.sol':{content:fs.readFileSync('Lifecycle.sol','utf8')}},
 settings:{optimizer:build.optimizer,evmVersion:build.evm,outputSelection:{'*':{'':['ast'],'*':['abi','storageLayout','evm.bytecode.object','evm.deployedBytecode']}}}};
const out=JSON.parse(solc.compile(JSON.stringify(spec),{import:n=>({contents:fs.readFileSync('../../node_modules/'+n,'utf8')})}));
const c=out.contracts['Lifecycle.sol'].Lifecycle, iface=new Interface(c.abi);
assert.equal(keccak256('0x'+c.evm.bytecode.object),build.coreBytecode);
const word=x=>toBeHex(BigInt(x),32), map=(slot,key)=>BigInt(keccak256(concat([word(key),word(slot)])));
const slot=n=>BigInt(c.storageLayout.storage.find(r=>r.label===n).slot);
const holder=actors.Bob, verifier=actors.Verifier, to=actors.Outsider;
const open=sec(batch.bookEnd), close=sec(batch.deliveryEnd);
const imm={issuer:actors.NCT,verifier,bookEnd:open,deliveryEnd:close,tradeEnd:sec(batch.tradeEnd),cancelEnd:sec(batch.cancelEnd),schedule:1};
const defs=out.sources['Lifecycle.sol'].ast.nodes.find(x=>x.name==='Lifecycle').nodes;
const rt=c.evm.deployedBytecode, buf=Buffer.from(rt.object,'hex');
for(const [key,refs] of Object.entries(rt.immutableReferences)){
  const name=defs.find(x=>x.id===Number(key)).name;
  for(const {start,length} of refs){assert.equal(length,32);buf.write(word(imm[name]).slice(2),start,32,'hex');}
}
const code='0x'+buf.toString('hex');
async function verify(method,now,qty,expected){
 const p=ganache.provider({chain:{chainId:31337,hardfork:'shanghai',time:new Date(now*1000)},wallet:{totalAccounts:0},logging:{quiet:true}});
 const rpc=(method,...params)=>p.request({method,params});
 try{
  assert.deepEqual(await rpc('eth_accounts'),[]);
  assert.equal(Number((await rpc('eth_getBlockByNumber','latest',false)).timestamp),now);
  const state={},set=(s,n)=>{state[word(s)]=word(n)};
  set(map(map(slot('_balances'),102),holder),qty); set(slot('escrow'),30000);
  set(slot('capacity'),25); set(map(slot('eligible'),holder),1); set(slot('cumulative'),qty);
  const delivering=method==='deliver';
  if(delivering){
    set(slot('reserved'),qty);set(map(map(slot('locked'),holder),102),qty);
    [holder,102,qty,0,1,open-36000].forEach((x,i)=>set(map(slot('bookings'),1)+BigInt(i),x));
  }
  const data=iface.encodeFunctionData(method,delivering?[1,0,qty,id('synthetic-meter')]:[102,qty,0]);
  let actual='accepted';
  try{const ret=await rpc('eth_call',{from:delivering?verifier:holder,to,data,gas:'0x300000'},'latest',{[to]:{code,state}});
      iface.decodeFunctionResult(method,ret);}
  catch(e){if(!e.data?.startsWith('0x08c379a0'))throw e;actual=iface.parseError(e.data).args[0]}
  assert.equal(actual,expected);
  assert.equal(await rpc('eth_getCode',to,'latest'),'0x');
  return {method,secondsFromOpening:now-open,qty,expected,actual};
 }finally{await p.disconnect()}
}
const checks=[await verify('deliver',open+17999,5,'too early'),await verify('deliver',open+18000,5,'accepted'),
 await verify('deliver',close,5,'delivery closed'),await verify('book',open-1,24,'window too short'),await verify('book',open-1,23,'accepted')];
console.log(JSON.stringify({scope:'OFFLINE_ONLY',compiler:build.compiler,creationHash:build.coreBytecode,
 intervals,originalNotice:proposal.scope,substitutedNotice:'untrusted evidence',checks,transactions:0,signatures:0},null,2));
