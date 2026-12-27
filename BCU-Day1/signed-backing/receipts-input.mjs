// No network access. Restore the scoped Verifier decision and independently recover its signer.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {sha,roles} from './prepare.mjs';
import {statement,validateSigned,marker,nonce,verifierNonce} from './statement.mjs';
const get=n=>JSON.parse(fs.readFileSync(new URL('private-session/'+n+'.json',import.meta.url)));
export function restoreBacking(){
 const s=get('backing-signed'),l=get('backing-lock');
 assert(/^verifier-\d+$/.test(l.local));assert.equal(l.action,'PERSONALLY_AUTHORIZE_BACKING_ONLY');
 const p=get(l.local+'-pair'),r=get(l.local+'-result'),q=get(l.local+'-decision'),logs=get(l.local+'-reads');
 assert.equal(q.action,l.action);assert.equal(q.decidedAt,p.decidedAt);assert.equal(r.status,'SIGNED');
 assert.deepEqual(p,l.pair);assert.equal(p.logHash,sha(JSON.stringify(logs)));
 assert.deepEqual(get('statement-'+s.digest),statement(s.until));
 for(const x of [q,p.one,p.two,r,l,l.client])assert.equal(x.digest,s.digest);
 assert.equal(l.client.account,roles.verifier);assert.equal(l.client.chainId,11155111);assert.equal(l.client.block,p.two.head.hash);
 assert.equal(l.client.marker,marker);assert.equal(l.client.seq,verifierNonce);assert.equal(l.client.nctNonce,nonce);
 assert(p.decidedAt<=p.one.started&&p.two.started-p.one.started>=61000&&p.two.head.number>p.one.head.number);
 assert(p.two.checkedAt-p.one.started<120000&&l.now>=p.two.checkedAt&&l.now-p.two.checkedAt<=30000);
 assert(r.at>=l.now&&r.at<s.until*1000);assert.deepEqual(p.one.nct,p.two.nct);
 validateSigned(s);return s;
}
