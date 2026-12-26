// Offline readback. No RPC or wallet is opened by this command.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {session,sha,read,file,json} from './io.mjs';
import {audit} from './audit.mjs';
import {input,gate,review} from './gate.mjs';
import {baseline} from './evm.mjs';
const ids=process.argv.slice(2);
assert(ids.length===2 && ids[0]!==ids[1]);
const compare=['batch.json','M-17.json','inspection.json','denial.json','proposal.json','preflight.json','vm-trace.json','reconciliation.json','controls.json','matrix.md'];
const manifests=[];
const values=ids.map(id=>{
  const s=session(id),m=s.get('manifest.json');
  for(const f of [...compare,'simulated-decision.json','tools.jsonl'])assert(m[s.rel+f]);
  for(const [f,h] of Object.entries(m))assert.equal(sha(f),h,f);
  manifests.push(sha(s.rel+'manifest.json'));
  const ctx=input(s),p=s.get('proposal.json'),d=s.get('simulated-decision.json'),vm=s.get('vm-trace.json');
  assert.deepEqual(review(ctx,'Alice',12,8),p);
  assert.deepEqual(gate(ctx,p,d,p.call,id),s.get('preflight.json'));
  assert.deepEqual(audit(ctx,p,d,id,vm),s.get('reconciliation.json'));
  assert.deepEqual(s.get('denial.json'),{status:'STOP',reason:'award split',proposalCreated:false});
  const logs=fs.readFileSync(file(s.rel+'tools.jsonl'),'utf8').trim().split('\n').map(l=>JSON.parse(l));
  assert.deepEqual(logs.map(r=>r.tool),['read-dated-evidence','read-dated-evidence','inspect-simulated-lifecycle',
    'review-issuance','review-issuance','load-mock-nct-decision','check-exact-intent','simulate-once','reconcile-vm-trace','control-tests']);
  assert.deepEqual(logs[4].output.call,p.call);assert.deepEqual(logs[5].output,d);
  const c=s.get('controls.json');
  assert(c.results.length===66 && c.results.every(t=>t.expected===t.actual));
  for(const sim of [vm,s.get('inspection.json').run,c.blocked,c.replay]){
    assert.deepEqual(sim.before,sim.after);assert.equal(sim.before.height,0);
    assert.equal(sim.rpcLog.filter(k=>k==='eth_call').length,1);
    assert(sim.rpcLog.every(k=>['eth_call','eth_chainId','eth_getCode','eth_getTransactionCount','eth_getBlockByNumber'].includes(k)));
  }
  assert.deepEqual(vm.results.slice(0,8).map(r=>r.state),baseline.steps.map(r=>r.state));
  return {hashes:compare.map(f=>sha(s.rel+f)),decision:{...d,run:'(per-run)'}};
});
assert.deepEqual(values[0],values[1]);
const result={ids,manifests,matchingFiles:compare,matchingMockContentExceptSession:true,verifiedToolRecordsPerRun:10,
  vmReturnsIdentical:true,matchedPhaseOneStates:8,noBroadcast:true,receipt:null};
if(fs.existsSync(file('originals.json')) && fs.existsSync(file('../../PROJECT_PROGRESS.md'))){
  const old=read('originals.json');
  for(const [f,h] of Object.entries(old))if(f!=='PROJECT_PROGRESS.md')assert.equal(sha('../../'+f),h,f);
  result.priorFilesVerifiedExcludingProgress=Object.keys(old).length-1;
  result.wordSHA256=old['正式报告.docx'];
}
console.log(json(result));
