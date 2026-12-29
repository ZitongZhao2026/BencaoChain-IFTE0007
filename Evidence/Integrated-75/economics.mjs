// Conditional GBP bids. Cash accounts and provider accounting below use integer pence.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const json=n=>JSON.parse(fs.readFileSync(new URL(n,import.meta.url)));
const {sold,final,slots,start,end,execution}=json('settlement.json');
const {budgetPence,reservationPence,buyerPence}=json('inputs.json').allocation;
const {cost,ask,cap,bookingThresholdAt8}=json('../Plan-B/Valuation/results.json');
const C=8,delivery=[.7,.9,1],booking=[.6,.75,.9,1];
const rows=booking.map(p=>delivery.map(d=>Math.round((p*(d*C+(1-d)*Math.min(C,cap))-cost)*100)/100));
assert.deepEqual(rows,[[4.24,4.48,4.6],[5.35,5.65,5.8],[6.46,6.82,7],[7.2,7.6,7.8]]);
assert.equal(bookingThresholdAt8,(ask+cost)/7.8);
const sum=x=>x.reduce((t,n)=>n+t,0);
for(let i=0;i<4;i++){
 let clock=start;
 for(const slot of slots.filter(s=>s.c===i)){
  assert(slot.begin>=clock&&slot.finish<end);
  assert.equal(slot.finish-slot.begin,slot.h*3600);clock=slot.finish;
  const tx=execution.find(e=>e.method==='deliver'&&e.args[0]===slot.booking);
  assert(tx.stamp>=clock && tx.stamp<end);assert.deepEqual(tx.args.slice(1,3),[i,slot.h]);
 }
}
const completion={reservedFee:reservationPence,providerCredits:sum(final.paid),escrow:final.escrow,
 pendingBondRelease:sum(final.pendingRelease),unspentBuyerBudget:final.cash[3],restrictedSellerCredit:final.cash[0]};
assert.equal(completion.reservedFee+completion.providerCredits+completion.escrow,budgetPence);
assert.equal(sum(sold.cash),buyerPence);assert.equal(completion.unspentBuyerBudget+completion.restrictedSellerCredit,buyerPence);
assert.equal(completion.pendingBondRelease,15000);
const earlier=json('../Integration/results.json');
const last=earlier.fixture.snapshots.at(-1);
const out={units:'bids GBP, accounting pence',C,cost,ask,cap,delivery,booking,rows,bookingThresholdAt8,completion,
 publicSectorResaleGainPence:sum(final.cash)-buyerPence,earlierFiveHourObservation:last,
 status:'No actual refund or bond transfer. Review claims before returning residual escrow. Authorised project use and income restrictions require external accounting.'};
console.log(JSON.stringify(out,null,2));
