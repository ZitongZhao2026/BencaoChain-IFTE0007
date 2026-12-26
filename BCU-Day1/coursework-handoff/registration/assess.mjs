// Separate public batch. No wallet interface. A proposal is never permission.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {AbiCoder,Transaction,keccak256,concat,ZeroHash,toQuantity as hex} from 'ethers';
import solc from 'solc';
import {expectedDeployment,expectedState,roles,backing,proof,sha,fixed,batch,handoff,lifecycle,terms} from '../prepare.mjs';
import {register} from '../audit.mjs';
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
const digest=sha(read('../live-review/creation-finding.json'));
assert.equal(digest,'9707c563cceee99a7e1b6e2c38b30c2ee296660b473adcc7006aa03bd39ecd94');
const finding=JSON.parse(read('../live-review/creation-finding.json'));
assert.equal(sha(read('../live-review/receipt-'+finding.pin.slice(2)+'/archive.json')),'c5c6eb3ccbe482528c01e221da15edf1e247f0660f1a602971fc636eec6ce873');
assert.equal(terms,read('../Terms.sol'));
export const d=expectedDeployment(9);
assert(finding.gate===d.g&&finding.token===d.t&&finding.authorizesNextAction===false&&finding.lateMs===33340);
assert.equal(finding.operator,roles.nct);
const abi=AbiCoder.defaultAbiCoder();
assert.deepEqual(backing.hours,[25,25,25,25]);assert.deepEqual(backing.bondPence,[5000,5000,5000,5000]);
assert.equal(backing.escrowPence,30000);assert.equal(fixed.cap,75);
assert.equal(lifecycle.encodeFunctionData('attest',lifecycle.decodeFunctionData('attest',register)),register);
const requestID=keccak256(abi.encode(['uint256','bytes32','address','address','bytes32','uint256'],[11155111,fixed.batchID,roles.verifier,d.t,keccak256(register),backing.version]));
// The issuance gas bound applies to executeAlice. This independent verifier call uses a lower unit price and its own limit.
export const gas=1800000,cap=1500000000n,tip=BigInt(fixed.maxPriorityFeePerGas);
assert(cap<=BigInt(fixed.maxFeePerGas)&&tip<=cap&&BigInt(gas)*cap<=BigInt(fixed.maxCostWei));
export const call=Object.freeze({from:roles.verifier,to:d.t,nonce:hex(1),data:register,value:'0x0',gas:hex(gas),maxFeePerGas:hex(cap),maxPriorityFeePerGas:hex(tip)});
const unsignedHash=Transaction.from({type:2,chainId:11155111,to:d.t,nonce:1,data:register,value:0n,gasLimit:gas,maxFeePerGas:cap,maxPriorityFeePerGas:tip,accessList:[]}).unsignedHash;
export const proposal={scope:'SEPOLIA_BACKING_REGISTRATION_ONLY',batch:batch.id,chain:11155111,requestID,requestBinding:'Off-chain reference. On chain a nonzero proof prevents repeated registration.',unsignedHash,
  previousDeployment:finding.pin,lateResponseMs:finding.lateMs,decisionScope:'Retain the exception and review the existing deployment only',
  function:lifecycle.getFunction('attest').format(),call,maximumCostWei:String(cap*BigInt(gas)),proof,backing,
  referenceBefore:{block:finding.number,limit:0,escrowPence:0,cumulative:0,alice:[0,0]},expectedAfter:{limit:75,escrowPence:30000,cumulative:0,alice:[0,0]},
  event:lifecycle.encodeEventLog(lifecycle.getEvent('Evidence'),[proof,75,fixed.proofExpiry]),
  issuerMayRegister:false,approved:false,submitted:false,issuanceAuthorized:false};
const source=read('../../sepolia-v3/phase7-alice-review-v3-5/ReadViews.sol');
assert.equal(sha(source),'901a4f88d4a10c7dfd87c2a45ddce386b43dd82342d04bf8a7f1f0bebdc26c69');
const build=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{'ReadViews.sol':{content:source}},
 settings:{optimizer:{enabled:true,runs:200},evmVersion:'shanghai',outputSelection:{'*':{'*':['evm.bytecode.object']}}}})));
const init='0x'+build.contracts['ReadViews.sol'].ReadViews.evm.bytecode.object;
const all=expectedState(d,'created');
const values={token:d.t,request:d.request,intent:d.intent,tokenCodeHash:d.tokenCodeHash,NCT:roles.nct,VERIFIER:roles.verifier,ALICE:roles.alice,
 phase:0,approvalBlock:0,approvedAt:0,expires:0,approvalEvidence:ZeroHash,
 PROOF:proof,SCHEDULE:fixed.schedule,BATCH:fixed.batchID,ISSUE_END:fixed.deadline,BOOK_END:fixed.proofExpiry,PRICE_LIMIT:BigInt(fixed.maxFeePerGas),PRIORITY_LIMIT:BigInt(fixed.maxPriorityFeePerGas)};
const gate=Object.entries(values).map(([name,out])=>({data:handoff.encodeFunctionData(name,[]),expected:handoff.encodeFunctionResult(name,[out])}));
export const views=[all.slice(0,19),...Array.from({length:4},(_,i)=>all.slice(19+i*13,32+i*13)),gate].map((rows,i)=>({
 input:{data:concat([init,abi.encode(['address','bytes[]'],[i===5?d.g:d.t,rows.map(r=>r.data)])]),gas:hex(4000000),value:'0x0'},
 expected:concat(rows.map(r=>r.expected))}));
if(process.argv[1]===new URL(import.meta.url).pathname||process.argv[1]===decodeURIComponent(new URL(import.meta.url).pathname))
 console.log(JSON.stringify(proposal,null,2));
