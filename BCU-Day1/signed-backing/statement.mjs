// Data and verification only. All signed inputs are supplied by the account holder.
import assert from 'node:assert/strict';
import {AbiCoder,TypedDataEncoder,verifyTypedData,Signature,isHexString,keccak256,concat} from 'ethers';
import {roles,fixed,proof,schedule,creation,backing,batch,seconds,expectedDeployment} from './prepare.mjs';
export const marker='0xef010063c0c19a282a1b52b07dd5a65b58948a07dae32b';
export const nonce=14, verifierNonce=3, candidate=expectedDeployment(nonce);
export const targets=[candidate.g,candidate.a,candidate.t];
assert(new Set(targets).size===3);
assert.deepEqual(backing.hours,[25,25,25,25]);assert.deepEqual(backing.bondPence,[5000,5000,5000,5000]);
assert.equal(backing.escrowPence,30000);
export function statement(until){
 assert(Number.isSafeInteger(until)&&until>seconds(batch.asOf)&&until<=fixed.deadline);
 const d=candidate;
 const domain={name:'BCU synthetic evidence only',version:'1',chainId:11155111,verifyingContract:d.a};
 const message={batch:fixed.batchID,gate:d.g,token:d.t,operator:roles.nct,schedule,proof,version:1,hoursPerCentre:25,bondPencePerCentre:5000,escrowPence:30000,cap:75,expiry:fixed.proofExpiry,submitBefore:until};
 const types={RegisterBacking:Object.keys(message).map(name=>({name,type:['gate','token','operator'].includes(name)?'address':['batch','schedule','proof'].includes(name)?'bytes32':'uint256'}))};
 const payload=TypedDataEncoder.getPayload(domain,types,message);
 return {payload,digest:TypedDataEncoder.hash(domain,types,message),until};
}
export function validateSigned(s){
 const expected=statement(s.until);
 assert.deepEqual(s.payload,expected.payload);assert.equal(s.digest,expected.digest);
 assert(isHexString(s.signature,65)&&['1b','1c'].includes(s.signature.slice(-2).toLowerCase()));
 assert.equal(Signature.from(s.signature).serialized,s.signature.toLowerCase());
 const {domain,types:{RegisterBacking},message}=s.payload;
 assert.equal(verifyTypedData(domain,{RegisterBacking},message,s.signature),roles.verifier);
 return concat([creation,AbiCoder.defaultAbiCoder().encode(['uint256','bytes'],[s.until,s.signature])]);
}
export function windowOpen(s,now,margin=0){
 assert(Number.isSafeInteger(now)&&now>=seconds(batch.asOf)&&s.until>now+margin&&s.until<=now+86400&&now+1800<fixed.deadline);
}
