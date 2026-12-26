import fs from 'node:fs';
import assert from 'node:assert/strict';
import solc from 'solc';
import {AbiCoder,concat,toQuantity as hex,dataLength} from 'ethers';
import {expectedState} from '../prepare.mjs';
import {d,views} from './assess.mjs';
const content=fs.readFileSync(new URL('RenewalViews.sol',import.meta.url),'utf8');
assert(solc.version().startsWith('0.8.30+commit.73712a01.'));
const build=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{'RenewalViews.sol':{content}},
 settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'*':['evm.bytecode.object']}}}})));
assert(!build.errors?.some(x=>x.severity==='error'));
const init='0x'+build.contracts['RenewalViews.sol'].RenewalViews.evm.bytecode.object;
const rows=expectedState(d,'created'),expected=concat(rows.map(x=>x.expected));
assert.equal(expected,concat(views.slice(0,5).map(x=>x.expected)));
assert.equal(dataLength(expected),79*32);
const data=concat([init,AbiCoder.defaultAbiCoder().encode(['address','bytes[]'],[d.t,rows.map(x=>x.data)])]);
assert(dataLength(data)<49152);
export const renewalViews=[{input:{data,gas:hex(4000000),value:'0x0'},expected},views[5]];
