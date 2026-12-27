import solc from 'solc';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {AbiCoder,concat,toQuantity as hex,keccak256} from 'ethers';
import {checkState} from './policy.mjs';
const content=fs.readFileSync(new URL('Observe.sol',import.meta.url),'utf8');
const compiled=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{'Observe.sol':{content}},settings:{viaIR:true,evmVersion:'shanghai',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['evm.bytecode.object']}}}})));
assert(!compiled.errors?.some(x=>x.severity==='error'));
const init='0x'+compiled.contracts['Observe.sol'].Observe.evm.bytecode.object;
export function observation(d,stage,approval){
 const rows=checkState(d,stage,approval);
 const data=concat([init,AbiCoder.defaultAbiCoder().encode(['address','address','address','bytes32','bytes32','bytes32','bytes[]'],[d.g,d.t,d.a,d.adapterHash,d.gateCodeHash,d.tokenCodeHash,rows.map(x=>x.data)])]);
 const expected=concat(rows.map(x=>x.expected));assert.equal(expected.length,6466);
 return {input:{gas:hex(5500000),value:'0x0',data},expected,hash:keccak256(expected)};
}
