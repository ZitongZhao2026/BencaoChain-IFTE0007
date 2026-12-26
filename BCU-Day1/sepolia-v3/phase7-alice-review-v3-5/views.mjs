// Only transport for the 71 fixed-block getters changes. No RPC or wallet imports.
import fs from 'node:fs';
import solc from 'solc';
import {createHash} from 'node:crypto';
import {AbiCoder,concat,toQuantity,dataSlice,dataLength} from 'ethers';
import {must} from '../plan.mjs';

const source=fs.readFileSync(new URL('./ReadViews.sol',import.meta.url),'utf8');
must(createHash('sha256').update(source).digest('hex')==='901a4f88d4a10c7dfd87c2a45ddce386b43dd82342d04bf8a7f1f0bebdc26c69'
  && solc.version().startsWith('0.8.30+commit.73712a01.'),'view reader source or compiler');
const build=JSON.parse(solc.compile(JSON.stringify({
  language:'Solidity',sources:{'ReadViews.sol':{content:source}},
  settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',
    outputSelection:{'*':{'*':['evm.bytecode.object']}}}
})));
must(!build.errors?.some(x=>x.severity==='error'),'view reader compilation');
const init='0x'+build.contracts['ReadViews.sol'].ReadViews.evm.bytecode.object;
const abi=AbiCoder.defaultAbiCoder();
export const sizes=Object.freeze([19,13,13,13,13]);
// Only these five zero-value, no-to eth_call payloads use this ceiling.
// Twice the rejected remote cap, not a measured remote gas requirement.
export const GROUP_CALL_GAS=4_000_000;
export const viewStart=10; // index in body(), after pending control
export const groupedCount=88-71+sizes.length;

// Canonical body is rebuilt by the verifier independently of the raw request log.
// Only public, sender-independent getters enter STATICCALL. The issue simulations stay direct.
export function groupedBody(p,tag,rest){
  must(rest.length===84,'unexpected body');
  let offset=viewStart;
  const groups=sizes.map(size=>{
    const calls=rest.slice(offset,offset+size);offset+=size;
    const inputs=calls.map(([method,tx,at])=>{
      must(method==='eth_call'&&at===tag&&tx.to===p.target&&Object.keys(tx).length===2,'unexpected getter');
      return tx.data;
    });
    const data=concat([init,abi.encode(['address','bytes[]'],[p.target,inputs])]);
    return ['eth_call',{data,gas:toQuantity(GROUP_CALL_GAS),value:'0x0'},tag];
  });
  return [...rest.slice(0,viewStart),...groups,...rest.slice(offset)];
}

export function expandValues(values){
  must(values.length===groupedCount,'grouped count');
  const start=4+viewStart;
  const results=sizes.flatMap((size,i)=>{
    const raw=values[start+i];
    const bytes=(i===0?19:15)*32;
    must(typeof raw==='string' && /^0x[0-9a-f]+$/.test(raw) && dataLength(raw)===bytes,
      'non-canonical group or missing getter');
    let cursor=0;
    const rows=Array.from({length:size},(_,j)=>{
      const begin=cursor;
      cursor+=i>0 && j===1 ? 96 : 32;
      return dataSlice(raw,begin,cursor);
    });
    must(cursor===bytes,'group boundary');
    return rows;
  });
  return [...values.slice(0,start),...results,...values.slice(start+sizes.length)];
}
