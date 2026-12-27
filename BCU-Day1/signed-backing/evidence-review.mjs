// Read-only tools for a supervised retrospective review. No network or signing API.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {batch,backing,roles,fixed,expectedDeployment,proof,seconds,handoff,sha} from './prepare.mjs';
import {clearWindow} from '../LocalControls/maintenance.mjs';
const file=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const tool=process.argv[2];
let output;
if(tool==='terms') output={batch:batch.id,asOf:batch.asOf,award:batch.awards[0],holder:batch.allowedIssue,backing};
else if(tool==='notice'){
 const notice=file('../inputs/M-17.json'); assert(clearWindow({...batch,bulletin:backing.bulletin},notice));
 output={notice,service:[batch.bookEnd,batch.deliveryEnd],overlap:false};
}else if(tool==='inspect'){
 // Only the pre-handoff projection. The underlying material is public.
 const {proposal:p,review:r}=file('../../Evidence/Agent-Audit/03-unsigned-intent.json').approve;
 const d=expectedDeployment(14), a=handoff.decodeFunctionData('approveAlice',p.data);
 assert.equal(p.from.toLowerCase(),roles.nct.toLowerCase());assert.equal(p.to.toLowerCase(),d.g.toLowerCase());
 assert.equal(p.chainId,11155111);assert.equal(BigInt(p.value),0n);
 assert.equal(p.request,d.request);assert.equal(p.intent,d.intent);assert.equal(a[0],d.intent);
 assert.equal(a[1],p.evidence);assert.equal(a[3],p.anchor);assert.equal(Number(a[4]),p.until);
 assert(r.checkedAt/1000<p.until && p.until<=seconds(batch.issueBefore) && p.until<=seconds(backing.expires));
 assert.equal(r.decision,'AUTHORIZED_PREVIEW_ONLY_WALLET_DECIDES');
 output={chain:p.chainId,operator:p.from,gate:d.g,token:d.t,recipient:roles.alice,method:'approveAlice',award:batch.awards[0],request:d.request,intent:d.intent,proof,cap:fixed.cap,decision:r.decision,checkedAt:r.checkedAt,validUntil:p.until,scope:'historical preview only'};
}else throw Error('Choose terms, notice or inspect');
console.log(JSON.stringify({tool,output},null,2));
