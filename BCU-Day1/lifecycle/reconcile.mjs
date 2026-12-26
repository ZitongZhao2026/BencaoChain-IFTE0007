import assert from 'node:assert/strict';
import {batch,ends} from './lab.mjs';
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const holders=['Alice','Chen','David','Bob'];
export function ledger(s,at,funding){
  const totals=k=>sum(holders.map(n=>s[n+'.'+k]));
  const centres=k=>sum(batch.centres.map(n=>s[n+'.'+k]));
  const outstanding=totals('Base')+totals('Reward');
  assert.equal(outstanding+s.burned,s.cumulative);
  assert(s.cumulative<=s.limit && s.limit<=75);
  assert.equal(totals('cash'),10000);
  assert.equal(centres('delivered'),s.burned);
  assert.equal(centres('paid')+s.escrow,funding);
  assert.equal(centres('reserved')+(s.lot1Open?5:0),totals('lockedBase')+totals('lockedReward'));
  for(const n of holders) for(const k of ['Base','Reward']) assert(s[n+'.locked'+k]<=s[n+'.'+k]);
  for(const n of batch.centres){
    const v=k=>s[n+'.'+k];
    assert(v('reserved')+v('delivered')<=v('capacity'));
    assert.equal(v('delivered')*400,v('paid'));
    assert.equal(v('delivered')*200,v('pending'));
    assert(v('pending')<=v('bond'));
  }
  const unused=s.limit-s.cumulative;
  assert(s.escrow>=400*(unused+outstanding));
  return {outstanding,unused,windowOpen:at<ends[2],issuableNow:s.paused||at>=ends[2]?0:unused,
    escrow:s.escrow,paid:centres('paid'),lockedBonds:centres('bond'),pending:centres('pending'),
    maximumRemedy:outstanding*600,buyerSellerCash:totals('cash')};
}
export function closeMain(main){
  const {state:s,ledger:l}=main.steps.at(-1);
  const rows=[
    ['Issued',20,s.cumulative],['Burned',5,s.burned],['Outstanding',15,l.outstanding],
    ['Unused cumulative headroom',55,l.unused],['Issuable after booking cutoff',0,l.issuableNow],
    ['G1 capacity including 25 reserve',100,s.burned+l.outstanding+l.unused+25],
    ['Alice cash gain (p)',2750,s['Alice.cash']],['Bob cash spent (p)',2750,batch.mockBobCash-s['Bob.cash']],
    ['Public budget (p)',40000,batch.capacityFee+l.paid+l.escrow],
    ['Escrow balance (p)',28000,l.escrow],['A paid (p)',2000,s['A.paid']],
    ['Bonds held (p)',20000,l.lockedBonds],['A pending only (p)',1000,s['A.pending']],
    ['Maximum on outstanding units (p)',9000,l.maximumRemedy]
  ];
  for(const [label,want,got] of rows) assert.equal(got,want,label);
  return rows;
}
// Separate off-chain counterfactual. Never changes the EVM snapshot.
function remedy(s,{requested,replaced,externalPence,defaultCentre,substitute,kind}){
  assert(['Base','Reward'].includes(kind));
  assert([requested,replaced,externalPence].every(n=>Number.isSafeInteger(n)&&n>=0));
  assert(requested>0 && requested<=s['Alice.'+kind] && replaced<=requested,'claim size');
  assert(batch.centres.includes(defaultCentre) && batch.centres.includes(substitute) && defaultCentre!==substitute,'centres');
  assert(replaced<=s[substitute+'.capacity']-s[substitute+'.delivered']-s[substitute+'.reserved'],'replacement capacity');
  const short=requested-replaced,rate=Math.min(600,externalPence);
  const providerPay=replaced*400,fromEscrow=short*Math.min(400,rate),fromBond=short*Math.max(0,rate-400);
  assert(fromBond<=s[defaultCentre+'.bond']-s[defaultCentre+'.pending'],'segregated margin');
  assert(providerPay+fromEscrow<=s.escrow,'escrow');
  const escrow=s.escrow-providerPay-fromEscrow;
  const bonds=Object.fromEntries(batch.centres.map(p=>[p,s[p+'.bond']-(p===defaultCentre?fromBond:0)]));
  const totalBonds=sum(Object.values(bonds));
  assert.equal(s.escrow+sum(batch.centres.map(p=>s[p+'.bond'])),escrow+totalBonds+providerPay+rate*short);
  return {short,providerPay,compensation:rate*short,fromEscrow,fromBond,escrow,bonds,totalBonds,
    restrictedToResearch:kind==='Base'};
}
export function failureBranch(main){
  const s=main.steps.at(-1).state;
  const inputs={requested:3,replaced:2,externalPence:800,defaultCentre:'B',substitute:'C',kind:'Reward'};
  const expected={short:1,providerPay:800,compensation:600,fromEscrow:400,fromBond:200,escrow:26800,
    bonds:{A:5000,B:4800,C:5000,D:5000},totalBonds:19800,restrictedToResearch:false};
  const actual=remedy(s,inputs);
  assert.deepEqual(actual,expected);
  const checks=[];
  const check=(name,want,got)=>{ assert.deepEqual(got,want); checks.push({name,expected:want,actual:got}); };
  check('Replacement and capped compensation',expected,actual);
  const cheap=remedy(s,{...inputs,externalPence:350});
  check('350p remedy, no bond draw',[350,0],[cheap.compensation,cheap.fromBond]);
  const restricted=remedy(s,{...inputs,kind:'Base'});
  check('Base restricted to research',true,restricted.restrictedToResearch);
  const full=remedy(s,{...inputs,replaced:3});
  check('Full replacement',[1200,0],[full.providerPay,full.compensation]);
  for(const [name,state,opts,reason] of [
    ['No cross-centre bond draw',{...s,'B.bond':199},inputs,'segregated margin'],
    ['No over-claim',s,{...inputs,requested:4},'claim size'],
    ['No unfunded remedy',{...s,escrow:1199},inputs,'escrow'],
    ['Replacement unavailable',{...s,'C.capacity':1},inputs,'replacement capacity']
  ]) {
    let actual='unexpected success';
    try { remedy(state,opts); } catch(e){ actual=e.message; }
    check(name,reason,actual);
  }
  return {mode:'Off-chain arithmetic only. Hypothetical prior reservation of the three remaining Rewards at B. No further burn or payout.',inputs,checks};
}
