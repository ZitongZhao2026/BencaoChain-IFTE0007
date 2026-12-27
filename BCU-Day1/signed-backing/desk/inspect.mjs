import assert from 'node:assert/strict';
import {keccak256,toQuantity as hex} from 'ethers';
import {connectReaders,limits,common} from './stages.mjs';
import {roles,fixed} from '../prepare.mjs';
import {statement,marker,verifierNonce,nonce,targets,windowOpen} from '../statement.mjs';
import {agree,num,header,identity} from '../reads.mjs';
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
