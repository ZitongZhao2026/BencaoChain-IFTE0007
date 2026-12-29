// Edinburgh International Data Facility, Access, public AND non-profit, GPU Service.
// Full devices, GBP per GPU hour, excl VAT. List updated 9 Nov 2026, read 29 Dec 2026.
// https://eidf.ed.ac.uk/access . Neither MIG slices nor a reservation or G1 quote.
import assert from 'node:assert/strict';
const rates={A100:1.20236,H100:1.96985,H200:2.36995};
const p=.9,d=.9,cost=.20,ask=5.50,cap=6,internal=4,overhead=20;
const bid=(c,b=p,recovery=1)=>b*(d*c+(1-d)*Math.min(c,cap)*recovery)-cost;
const gbp=x=>Math.round(x*100)/100;
const scenarios=Object.entries({...rates,internal:4,cap:6,urgent:8,high:10}).map(([label,c])=>({
 label,c,bid:gbp(bid(c)),surplus:gbp(bid(c)-ask),tenHourNet:gbp(10*(c-internal)-overhead)
}));
const crossing=((ask+cost)/p-(1-d)*cap)/d;
assert(crossing>cap && bid(6.37)<ask && bid(6.38)>ask);
const data={rates,p,d,cost,ask,cap,internal,overhead,averageAt75:gbp(400/75),scenarios,
 breakEvenCost:crossing,minimumWholePenceCost:Math.ceil(crossing*100),bookingThresholdAt8:(ask+cost)/(8*d+(1-d)*cap),
 noRecoveryAt8:gbp(bid(8,p,0)),booking:[.6,.75,.9,1].map(b=>[b,gbp(bid(8,b))]),
 netAt8:[0,3,5,10].map(h=>[h,h*(8-internal)-overhead]),
 shortfallAt8:[1,.5,0].map(recovered=>[recovered,25*8-100-50*recovered])};
assert.equal(scenarios[5].bid,6.82);assert.equal(scenarios[1].bid,1.57);
console.log(JSON.stringify(data,null,2));
