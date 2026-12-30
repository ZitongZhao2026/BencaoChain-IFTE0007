import fs from 'node:fs';
import assert from 'node:assert/strict';
const json=k=>JSON.parse(fs.readFileSync(new URL(k,import.meta.url)));
const {Edinburgh,Kings}=json('prices.json');
const {rates,p,d,cost,ask,cap,internal,overhead}=json('../Plan-B/Valuation/results.json');
assert.deepEqual(rates,Edinburgh.rates);
const money=x=>Math.round(x*100)/100;
const bid=C=>p*(d*C+(1-d)*Math.min(C,cap))-cost;
const threshold=((ask+cost)/p-(1-d)*cap)/d;
assert(threshold>cap&&bid(6.37)<ask&&bid(6.38)>=ask);
const scenarios=[];
for(const [source,series] of Object.entries({Edinburgh:rates,Kings:Kings.rates,assumed:{urgent:8}})){
 for(const [device,C] of Object.entries(series)){
  const bound=C-cost;
  assert(bid(C)<=bound+1e-10);
  if(source!=='assumed')assert(C<ask&&C<internal);
  scenarios.push({source,device,C,netBid:money(bid(C)),upper:money(bound),incrementAt10Hours:money(10*(C-internal)-overhead)});
 }
}
const {sold,final,execution}=json('6dc54a/settlement.json');
const initial=execution[0].before.cash;
const changes=sold.cash.map((a,i)=>a-initial[i]);assert.deepEqual(changes,[2750,0,0,-2750]);
assert.deepEqual(sold.cash,final.cash);assert.equal(changes.reduce((a,b)=>a+b),0);
assert.equal(final.paid.reduce((a,b)=>a+b)+final.escrow+10000,40000);
console.log(JSON.stringify({scenarios,threshold,minPence:Math.ceil(100*threshold),H100PriceRatio:money(threshold/rates.H100),changesPence:changes,transferNetPence:0,urgentBreakEvenHours:overhead/(8-internal)},null,2));
