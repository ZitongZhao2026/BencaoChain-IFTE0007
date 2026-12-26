// Only an externally returned NCT decision can be authenticated. No signing API.
import {TypedDataEncoder,verifyTypedData,id,isHexString} from 'ethers';
import {must} from '../plan.mjs';
import {deadline,hosts} from './policy.mjs';
import {ROUND_MS} from './cadence.mjs';
export const action='NCT APPROVES ONE EXACT ALICE ISSUE AFTER PRIOR CANCELLATION FOR HUMAN SIGNING ONLY; NO AGENT AUTHORITY';
const prior='0x354b518c92998b7e124ff493709090aaf59fbe4bd48b89f5b3ae86b303c1cb41';
const types={AliceDecision:[
 ['action','string'],['session','bytes32'],['priorCancellation','bytes32'],['issuer','address'],
 ['recipient','address'],['base101','uint256'],['reward102','uint256'],['request','bytes32'],
 ['callDigest','bytes32'],['schedule','bytes32'],['proof','bytes32'],['proofVersion','uint256'],
 ['issueBefore','uint256'],['valueWei','uint256'],['nonce','uint256'],['gasLimit','uint256'],
 ['maxFeePerGas','uint256'],['maxPriorityFeePerGas','uint256'],['maxCostWei','uint256'],
 ['reviewHash','bytes32'],['tipNumber','uint256'],['tipHash','bytes32'],['evidenceHash','bytes32'],
 ['preparedAtMs','uint256'],['decisionRequestedAtMs','uint256'],['expiresAtMs','uint256']
].map(([name,type])=>({name,type}))};
export const digest=obj=>id(JSON.stringify(obj));
export function describe(p,f,session,first,second,tip,evidenceHash,preparedAtMs,sessionLimit){
  const call=p.calls.issue;
  const expiresAtMs=Math.min(sessionLimit,deadline,first.start+120000,first.anchor.timestamp*1000+120000,second.start+ROUND_MS,
    second.anchor.timestamp*1000+120000,tip.timestamp*1000+120000);
  must(preparedAtMs>=second.end&&preparedAtMs<expiresAtMs,'review already stale');
  return {phase:'NEW_REVIEW_AFTER_CANCELLATION',executionAuthorized:false,session,hosts:{...hosts},
    priorCancellation:prior,action,chainId:p.chainId,issuer:p.r.nct,target:p.target,method:'issue',
    recipient:p.r.alice,base101:12,reward102:8,valueWei:'0',nonce:second.invariants.nonce,
    request:p.request,schedule:p.schedule,proof:p.proof,proofVersion:1,
    proofExpiry:second.invariants.state.validUntil,issueBefore:deadline/1000,
    calldata:call.data,callDigest:call.digest,first:first.anchor,second:second.anchor,tip,
    current:{balances:[second.invariants.state['alice.balanceOf.101'],second.invariants.state['alice.balanceOf.102']],
      cumulative:second.invariants.state.cumulative,limit:second.invariants.state.liveLimit,
      claimed:second.invariants.state['alice.award'][2],used:second.invariants.state.requestUsed},
    indicativeQuotesWeiPerGas:{first:first.quotesWeiPerGas,second:second.quotesWeiPerGas},
    estimate:second.invariants.estimate,fees:f,worstCaseWei:String(BigInt(f.gasLimit)*BigInt(f.maxFeePerGas)),
    evidenceHash,preparedAtMs,expiresAtMs};
}
export function challenge(review,decisionRequestedAtMs){
  must(Number.isSafeInteger(decisionRequestedAtMs)&&decisionRequestedAtMs>=review.preparedAtMs&&
    decisionRequestedAtMs<review.expiresAtMs,'decision time');
  const domain={name:'BencaoChain Alice review',version:'3.5',chainId:review.chainId,verifyingContract:review.target};
  const fields={...review,...review.fees,reviewHash:digest(review),decisionRequestedAtMs,
    tipHash:review.tip.hash,tipNumber:review.tip.number};
  const message=Object.fromEntries(types.AliceDecision.map(({name})=>[name,fields[name]]));
  const hash=TypedDataEncoder.hash(domain,types,message);
  return {domain,types:structuredClone(types),message,hash};
}
export function authenticate(packet,signature,receivedAtMs){
  const {domain,types,message,hash}=packet;
  must(Number.isSafeInteger(receivedAtMs)&&receivedAtMs>=message.decisionRequestedAtMs &&
    receivedAtMs<message.expiresAtMs,'decision expired');
  must(domain.version==='3.5' && message.action===action && message.priorCancellation===prior &&
    isHexString(signature,65)&&TypedDataEncoder.hash(domain,types,message)===hash&&
    verifyTypedData(domain,types,message,signature)===message.issuer,'independent NCT decision required');
}

