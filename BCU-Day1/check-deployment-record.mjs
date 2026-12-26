// Reads archived public evidence only. No provider, wallet, signing or submission.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getAddress,keccak256,getCreateAddress,Transaction} from 'ethers';
const read=name=>JSON.parse(readFileSync(new URL('../Sepolia/'+name+'.json',import.meta.url),'utf8'));
const pre=name=>read('12-deployment-review/'+name), post=name=>read('01-deployment/'+name);
const a=pre('comparison'), b=pre('awaiting-wallet'), c=pre('observation'), d=post('observed'), v=post('verified');
assert(a.stage==='deploy' && a.chainId===11155111 && a.to===null && a.valueWei==='0');
assert(!a.registrationAuthorized && !a.issuanceAuthorized && !a.walletConfirmed);
assert(a.callDigest===b.callDigest && a.dataHash===b.dataHash && b.requestsOpened===1);
assert(c.network==='Sepolia' && c.accountLabel==='NCT' && !c.confirmedByUser && !c.receiptVerified);
assert(Date.parse(a.time)<Date.parse(b.recordedUTC) && Date.parse(b.recordedUTC)<Date.parse(c.timeUTC) && Date.parse(c.timeUTC)<Date.parse(v.utc));
assert(b.nonce===a.nonce && c.requestNonce===b.nonce && c.requestGasLimit===a.limit);
assert(d.hash===v.txHash && v.deployDataHash===a.dataHash && v.stage==='deploy');
for(const endpoint of [0,3]){
 const {tx,receipt:r}=post('tx-'+endpoint),{block,parent,state:[prior,next]}=post('blocks-'+endpoint);
 const signed=Transaction.from({type:Number(tx.type),chainId:tx.chainId,nonce:Number(tx.nonce),gasLimit:tx.gas,
   maxFeePerGas:tx.maxFeePerGas,maxPriorityFeePerGas:tx.maxPriorityFeePerGas,to:tx.to,value:tx.value,
   accessList:tx.accessList,data:tx.input,signature:{r:tx.r,s:tx.s,yParity:Number(tx.yParity??tx.v)}});
 assert(signed.hash===tx.hash && tx.hash===d.hash && signed.from===getAddress(a.from) && signed.to===null);
 assert(signed.chainId===11155111n && signed.nonce===a.nonce && signed.value===0n && signed.gasLimit===BigInt(a.limit));
 assert(keccak256(signed.data)===a.dataHash && getCreateAddress(signed)===getAddress(a.targetIfDirectCreate));
 assert(r.transactionHash===tx.hash && Number(r.status)===1 && getAddress(r.contractAddress)===getAddress(v.contract));
 assert(block.hash===r.blockHash && block.hash===tx.blockHash && parent.hash===block.parentHash && block.transactions[Number(r.transactionIndex)]===tx.hash);
 assert(Number(block.timestamp)*1000===Date.parse(v.utc) && Number(block.number)===v.block);
 assert(prior.tag===parent.number && next.tag===block.number && prior.code==='0x' && keccak256(next.code)===a.runtimeHash);
 assert(Number(prior.nonce)===a.nonce && Number(next.nonce)===a.nonce+1);
 assert(BigInt(prior.balance)-BigInt(next.balance)===BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice));
}
console.log(JSON.stringify({scope:'DEPLOYMENT_ONLY',requestUTC:b.recordedUTC,promptSeenUTC:c.timeUTC,
 operatorReportedConfirmation:d.source,independentApprovalTimestamp:null,blockUTC:v.utc,
 transaction:v.txHash,contract:v.contract,priorCode:'0x',runtimeBytes:v.runtimeBytes,receiptsMatched:2,
 authorisedIssuanceEstablished:false,approvedTokenLifecycleActionEstablished:false},null,2));
