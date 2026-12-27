// Scope authorises previews only. The signed wallet envelope is checked separately.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {isHexString,keccak256} from 'ethers';
import {roles,sha,proof,batch} from '../prepare.mjs';
import {d,initial,restore,doubleCheck,connectReaders,stageRound,propose} from './stages.mjs';
import {steps,providers,beforeWallet} from './policy.mjs';
import {auditAll,validatePair} from './audit.mjs';
import {restoreBacking} from '../receipts-input.mjs';
import {rpcCall} from '../reads.mjs';
export function ticket(ctx,stage){
 const p=stage.proposal;
 assert.deepEqual(p,propose(ctx,stage.anchor,p.nonce));
 return {batch:batch.id,proof,gate:d.g,token:d.t,adapter:d.a,adapterHash:d.adapterHash,gateCodeHash:d.gateCodeHash,tokenCodeHash:d.tokenCodeHash,
  recipient:roles.alice,base:12,reward:8,method:['constructor','approveAlice','executeAlice'][ctx.completed.length],
  previous:ctx.completed.at(-1)?.transactionHash??null,calldataHash:keccak256(p.data),
  p,tx:rpcCall(p),tag:stage.head,view:stage.view,anchor:stage.anchor};
}
export function release(ctx,selected,decision,pair,logs,wallet,now,locked){
 const {first,reviewHash,...second}=pair;
 const p=second.proposal;
 assert.deepEqual(selected.p,ticket(ctx,first).p);
 assert.deepEqual(first.proposal,p);
 assert.equal(decision.digest,p.unsignedHash);assert.equal(decision.intent,p.intent);
 assert.equal(wallet.account,p.from);assert.equal(wallet.block,second.head.hash);assert.equal(wallet.balance,second.balance);
 const review={chainId:wallet.chainId,accounts:[wallet.account],pending:wallet.pending,latest:wallet.latest,balance:wallet.balance,
  checkedAt:second.checkedAt,now,decidedAt:decision.at,providers,reviewHash,decision:decision.action,
  previewDigest:decision.digest,boundReview:wallet.boundReview,alreadyHandedOff:locked};
 const pin={step:p.step,proposal:p,review,anchor:second.anchor};
 const machine={first,second,logs};
 validatePair(machine,pin);beforeWallet(p,propose(ctx,second.anchor,p.nonce),review);
 return {pin,machine};
}
