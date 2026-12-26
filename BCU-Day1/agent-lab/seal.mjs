import fs from 'node:fs';
import assert from 'node:assert/strict';
import {file,session,sha} from './io.mjs';
const s=session(process.argv[2]);
const c=s.get('controls.json'),r=s.get('reconciliation.json'),p=s.get('proposal.json');
assert(c.results.length===66 && c.results.every(t=>t.expected===t.actual));
assert.deepEqual(r.observed,p.call);
assert.equal(r.status,'SIMULATED_MATCH');
const table=(head,rows)=>[head,head.map(()=>'---'),...rows].map(a=>'| '+a.join(' | ')+' |').join('\n');
s.put('matrix.md',[
'# Agent review · G1-LAB-02',
'Simulation only. No human approval, signature, broadcast, transaction receipt or persistent change.',
'## Exact call',
'An 8/12 request stopped at the award check. The 12/8 proposal, fixed mock digest and observed NCT call matched. Eight lifecycle calls and a read of the used request were traced. Twelve simulated event records were decoded.',
'Approved mock digest `'+p.digest+'`. See [VM observations](vm-trace.json), [proposal](proposal.json), [mock decision](simulated-decision.json), [tool outputs](tools.jsonl) and [reconciliation](reconciliation.json).',
'## After issue',table(['Field','Expected before','Expected after','Observed before','Observed after'],r.issuance),
'## After service',table(['Field','Expected','Observed'],r.final),
'## Controls',
'Three positive controls and 63 expected stops. The two EVM cases use new eth_call scenarios. The other adverse cases are software checks on copies of input data or observations.',
table(['Layer','Positive','Expected stop'],Object.entries(c.groups).map(([k,v])=>[k,v.positive,v.rejected])),
table(['ID','Layer','Check','Expected','Observed'],c.results.map((x,i)=>[i+1,x.stage,x.label,x.expected,x.actual]))
].join('\n\n')+'\n');
const list=fs.readdirSync(file(s.rel)).map(f=>s.rel+f).concat(fs.readdirSync(file('.')).filter(f=>f.endsWith('.mjs')||['AGENT.md','mock-policy.json'].includes(f)),
  ['../package.json','../package-lock.json','../inputs/M-17.json',...['Lifecycle.sol','Simulation.sol','cases.mjs','lab.mjs','reconcile.mjs','batch.json'].map(f=>'../lifecycle/'+f)]);
s.put('manifest.json',Object.fromEntries(list.map(f=>[f,sha(f)])));
console.log(JSON.stringify({status:'SEALED',files:list.length}));
