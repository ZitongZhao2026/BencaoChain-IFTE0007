// No wallet or decision. Check the exact public statement with two independent fresh snapshots.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {inspect} from './verify-backing.mjs';
import {statement} from './statement.mjs';
import {probe} from './probe.mjs';
import {initial} from './stages.mjs';
import {sha} from './prepare.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
assert.equal(process.argv[2],'--read-only');initial();
const data=statement(Number(process.argv[3])),cost=probe(data);
const dest='evidence/statement-'+Date.now();
fs.mkdirSync(dest,{mode:0o700});
const logs=[{},{}],result={mode:'UNSIGNED_STATEMENT_READ_ONLY',signed:false,approved:false,wallet:false,passed:false,data,rounds:[]};
try{
 const first=await inspect(data,cost,logs[0]);result.rounds.push(first);
 await wait(Math.max(0,first.started+61050-Date.now()));
 const second=await inspect(data,cost,logs[1]);result.rounds.push(second);
 assert.deepEqual(first.nct,second.nct);
 assert(second.head.number>first.head.number&&second.started-first.started>=61000&&second.checkedAt-first.started<120000);
 result.passed=true;
}catch(e){result.error=e.message.slice(0,280);result.where=e.stack.split('\n')[1].split('/').at(-1);process.exitCode=1}
finally{
 const raw=JSON.stringify(logs,null,2)+'\n';result.logSHA256=sha(raw);
 fs.writeFileSync(dest+'/logs.json',raw,{flag:'wx',mode:0o600});
 fs.writeFileSync(dest+'/summary.json',JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
 console.log(dest,result.passed,result.data.digest,result.rounds.map(x=>[x.head.number,x.checkedAt-x.started]),result.error,result.where);
}
