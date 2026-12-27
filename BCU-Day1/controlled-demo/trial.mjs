// Only the deployment stage. This command cannot open a wallet.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {initial,doubleCheck} from './stages.mjs';
import {sha} from './prepare.mjs';
assert.deepEqual(process.argv.slice(2),['--read-only']);
const ctx=initial(),dir=new URL('evidence/refresh-'+Date.now()+'/',import.meta.url);
fs.mkdirSync(dir,{mode:0o700});
const save=(file,val)=>{const s=JSON.stringify(val,null,2)+'\n';fs.writeFileSync(new URL(file+'.json',dir),s,{flag:'wx',mode:0o600});return sha(s)};
const logs={},out={mode:'DEPLOYMENT_READ_ONLY_TRIAL',wallet:false,approved:false,submissions:0,passed:false};
try{
 const pair=await doubleCheck(ctx,logs);
 out.rounds=[pair.first,pair].map(x=>({head:x.head,started:x.started,finished:x.checkedAt,digest:x.proposal.unsignedHash,checks:x.checks}));
 out.reviewHash=pair.reviewHash;out.passed=true;
}catch(e){out.error=e.message.slice(0,300);out.where=e.stack.split('\n').slice(1,4).map(s=>s.split('/').at(-1));process.exitCode=1}
finally{
 out.logHashes=Object.fromEntries(Object.entries(logs).map(([n,x])=>[n,save(n,x)]));save('summary',out);
 console.log(dir.pathname.split('/').at(-2),JSON.stringify(out));
}
