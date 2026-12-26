import {isDeepStrictEqual as same} from 'node:util';
import {AbiCoder,ZeroAddress} from 'ethers';
import {actors,token,target,intent} from '../lifecycle/lab.mjs';
import {ledger,closeMain} from '../lifecycle/reconcile.mjs';
import {baseline,main,request,probe} from './evm.mjs';
import {gate,check,time,clock} from './gate.mjs';
export function workflow(p,d){
  const steps=structuredClone(main);
  steps[1]={...steps[1],data:p.call.data,fixture:d.approvedDigest,at:time};
  for(let i=2;i<=4;i++)steps[i].at=clock+i*60;
  steps.push({...probe(['used',request]),at:steps[7].at});
  return steps;
}
const abi=AbiCoder.defaultAbiCoder();
export function audit(ctx,p,d,run,x){
  check(x.contract===target && x.chainId===31337,'run target');
  check(same(x.before,x.after) && x.before.height===0 && x.before.transactions===0 && x.after.noLabCode,'persistent state');
  check(x.results.length===9 && x.results.every(r=>r.ok),'simulation failed');
  check(x.calls.length===9,'unexpected calls');
  const observed=x.calls[1];
  const approval=gate(ctx,p,d,observed,run);
  const plan=workflow(p,d);
  const steps=[];
  for(const [i,t] of plan.entries()){
    const call=x.calls[i],r=x.results[i];
    check(same(call,{chainId:31337,from:actors[t.who],to:target,value:'0',data:t.data}) &&
      intent(t.who,call.data)===t.fixture,'other call mismatch');
    if(i<8){
      check(same(r.state,baseline.steps[i].state),'ledger drift '+t.fn);
      check(r.output===baseline.steps[i].returnData,'result mismatch');
      steps.push({action:t.fn,actor:t.who,at:t.at,state:r.state,ledger:ledger(r.state,t.at,30000)});
    }
  }
  check(same(x.results[0].state,ctx.v.state),'prestate mismatch');
  check(same(x.results[8].state,x.results[7].state) &&
    x.results[8].output===token.encodeFunctionResult('used',[true]),'request unconsumed');
  const logs=x.logs.map(l=>{
    const event=token.parseLog({topics:l.topics,data:l.data});
    check(l.address===target && l.event===event.name && same(l.args,Array.from(event.args,String)),'event encoding');
    return [l.event,...l.args];
  });
  const issued=logs.filter(l=>l[0]==='Issued');
  check(same(issued,[['Issued',request,actors.Alice,'12','8']]),'issue event');
  const transfers=logs.filter(l=>l[0]==='TransferSingle');
  check(same(transfers,[
    ['TransferSingle',actors.NCT,ZeroAddress,actors.Alice,'101','12'],
    ['TransferSingle',actors.NCT,ZeroAddress,actors.Alice,'102','8'],
    ['TransferSingle',actors.Bob,actors.Alice,actors.Bob,'102','5'],
    ['TransferSingle',actors.Verifier,actors.Bob,ZeroAddress,'102','5']
  ]),'transfer events');
  check(same(logs.filter(l=>!['Issued','TransferSingle'].includes(l[0])),[
    ['Evidence',p.proof,'75',String(p.deadline)],
    ['Listed','1',actors.Alice,'5','550'],['Settled','1',actors.Bob,'5','2750'],
    ['Confirmed','1',actors.Bob,'102','5','0'],['Cancelled','1'],
    ['Confirmed','2',actors.Bob,'102','5','0'],
    ['Fulfilled','2',String(token.decodeFunctionData('deliver',main[7].data)[3]),'5','2000']
  ]),'lifecycle events');
  const [owner,issuer,contract,initial,rows]=abi.decode(['address','address','address','bytes','tuple(bool,bytes,bytes)[]'],x.raw);
  const encodeState=s=>'0x'+Object.values(s).map(n=>n.toString(16).padStart(4,'0')).join('');
  check(owner===baselineOwner && issuer===actors.NCT && contract===target && initial===encodeState(baseline.initial) &&
    rows.length===9 && rows.every(([ok,out,s],i)=>ok && out===x.results[i].output && s===encodeState(x.results[i].state)),'raw result');
  const before=steps[0],after=steps[1];
  const issuance=[
    ['Alice Base',0,12,before.state['Alice.Base'],after.state['Alice.Base']],
    ['Alice Reward',0,8,before.state['Alice.Reward'],after.state['Alice.Reward']],
    ['Cumulative',0,20,before.state.cumulative,after.state.cumulative],
    ['Unused',75,55,before.ledger.unused,after.ledger.unused],
    ['Escrow (p)',30000,30000,before.state.escrow,after.state.escrow],
    ['Claimed',0,1,before.state['Alice.claimed'],after.state['Alice.claimed']]
  ];
  for(const [n,a,b,c,e] of issuance)check(a===c && b===e,'issuance '+n);
  return {status:'SIMULATED_MATCH',realApproval:false,signed:false,broadcast:false,receipt:null,
    observed,approval,issueEvent:issued[0],usedBefore:ctx.v.used,usedAfter:true,issuance,steps,
    final:closeMain({steps}),observedEvents:logs.length,checkedLifecycleCalls:8};
}
const baselineOwner=abi.decode(['address'],baseline.raw)[0];
