import assert from 'node:assert/strict';
import fs from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {start,build,batch,read,sha,actors,target,schedule,proof,token} from './lab.mjs';
import {cases} from './cases.mjs';
import {ledger,closeMain,failureBranch} from './reconcile.mjs';
const now=new Date().toISOString();
const lab=start();
const report={mode:'SIMULATION ONLY. No signatures, submissions or human approvals.',createdUTC:now,
  batch,build,node:process.version,dependencies:read('../package.json').dependencies,
  chainId:31337,simulatedAddresses:{actors,target},schedule,proof,methods:lab.methods,scenarios:[]};
const sources=['Lifecycle.sol','Simulation.sol','lab.mjs','cases.mjs','reconcile.mjs','run.mjs','batch.json',
  '../inputs/M-17.json','../package.json','../package-lock.json'];
const fingerprint=()=>Object.fromEntries(sources.map(f=>[f,sha(f)]));
report.sourceSHA256=fingerprint();
let matrix=[],ok=0,bad=0,setup=0;
try {
  report.before=await lab.tip();
  for(const test of cases){
    const result=await lab.execute(test.steps);
    result.name=test.name;
    report.scenarios.push(result);
    const state={...result.initial};
    for(const [k,v] of Object.entries(state)) assert.equal(v,k==='Bob.cash'?10000:0,k);
    let funding=0;
    for(const [i,s] of result.steps.entries()){
      const key=test.name+'-'+String(i+1).padStart(2,'0');
      s.key=key;
      assert.equal(s.actual,s.expected,key+' '+s.label);
      if(s.fn==='attest' && s.expected==='OK')funding=s.changes.escrow;
      Object.assign(state,s.changes);
      if(!isDeepStrictEqual(s.state,state))console.error(key,s.label);
      assert.deepEqual(s.state,state,key+' observed counters must equal expected snapshot');
      if(s.actual==='OK' && ['list','book'].includes(s.fn)){
        const id=token.decodeFunctionResult(s.fn,s.returnData)[0];
        assert.equal(Number(id),state[s.fn==='list'?'lots':'bookings']);
      }
      s.ledger=ledger(s.state,s.at,funding);
      s.pass=true;
      if(s.setup){ setup++;continue; }
      if(s.actual==='OK')ok++;else bad++;
      matrix.push([key,s.label,s.expected,s.actual,'PASS']);
    }
    console.log(test.name,'passed',test.steps.length,'steps including setup');
  }
  report.mainLedger=closeMain(report.scenarios[0]);
  report.defaultBranch=failureBranch(report.scenarios[0]);
  report.after=await lab.tip();
  assert.deepEqual(report.after,report.before);
  assert.equal(report.after.height,0);
  assert.deepEqual(report.sourceSHA256,fingerprint());
  report.totals={scenarios:cases.length,positiveSteps:ok,expectedRejections:bad,setupExcluded:setup,
    mainReconciliationRows:report.mainLedger.length,separateFinancialChecks:report.defaultBranch.checks.length};
  const dir='runs/'+now.replace(/[:.]/g,'-');
  fs.mkdirSync('runs',{recursive:true});fs.mkdirSync(dir);
  const save=(file,body)=>fs.writeFileSync(dir+'/'+file,body,{flag:'wx'});
  save('results.json',JSON.stringify(report,null,2)+'\n');
  const table=(head,rows)=>[head,head.map(()=>'---'),...rows].map(r=>'| '+r.join(' | ')+' |').join('\n');
  const main=report.scenarios[0].steps.map(s=>[s.key,s.label,s.state['Alice.Base'],s.state['Alice.Reward'],
    s.state['Bob.Reward'],s.state['Alice.lockedReward'],s.state['Bob.lockedReward'],s.state.cumulative,
    s.ledger.outstanding,s.ledger.unused,s.ledger.issuableNow,s.state.escrow,s.ledger.paid]);
  const text=['# G1-LAB-02 · simulated lifecycle',report.mode,
    'Ganache 31337, Shanghai. All monetary values in pence. '+cases.length+' independent eth_call scenarios, '+
    ok+' successful steps and '+bad+' expected rejections. '+setup+' repeated setup steps excluded. Counts describe steps, not independent tests.',
    'Each step checks 58 counters. A refusal must match its exact reason and leave all observed counters unchanged. See [raw calls and snapshots](results.json).',
    '## Main path',table(['Step','Action','A Base','A Reward','B Reward','A locked','B locked','Minted','Live','Unused','Issuable now','Escrow','Paid'],main),
    'A and B denote Alice and Bob in this table. The last delivery occurs after bookings close. Unused headroom cannot then be issued.',
    '## Reconciliation',table(['Measure','Expected','Observed'],report.mainLedger),
    '## EVM checks',table(['ID','Action','Expected','Observed','Result'],matrix),
    '## Separate default model',report.defaultBranch.mode,
    table(['Check','Expected','Observed'],report.defaultBranch.checks.map(c=>[c.name,JSON.stringify(c.expected),JSON.stringify(c.actual)])),
    '## Persistence','Identical genesis block and state root before and after. No transactions, deployed contracts or receipts persisted.'].join('\n\n');
  save('matrix.md',text+'\n');
  save('checksums.json',JSON.stringify(Object.fromEntries(['results.json','matrix.md'].map(f=>[f,sha(dir+'/'+f)])),null,2)+'\n');
  console.log(dir,report.totals);
} finally { await lab.close(); }
