import assert from 'node:assert/strict';
import fs from 'node:fs';
export function timing(root){
 const data=step=>JSON.parse(fs.readFileSync(new URL('Sepolia/15-signed-backing/'+step+'.json',root)));
 const rows=[];
 for(const step of ['approve','execute']){
  const {record:r,pin,machine,logs}=data(step),p=pin.proposal;
  assert.equal(pin.anchor.time,p.anchorTime);
  for(const s of [machine.first,machine.second])assert.deepEqual(s.anchor,pin.anchor);
  for(const provider of ['nodies','publicnode','tenderly']){
   for(const [list,height,time,hash,minimum] of [[machine.logs[provider],p.ancestor,p.anchorTime,p.anchor,2],[logs[provider],p.ancestor,p.anchorTime,p.anchor,1],[logs[provider],r.number,r.time,r.hash,1]]){
    const hits=list.filter(e=>e.request.method.startsWith('eth_getBlockBy')&&Number(e.response?.result?.number)===height);
    assert(hits.length>=minimum);
    for(const e of hits){assert.equal(e.request.id,e.response.id);assert.equal(e.response.result.hash,hash);assert.equal(Number(e.response.result.timestamp),time)}
   }
  }
  assert.equal(p.until-p.anchorTime,900);
  const age=r.time-p.anchorTime;assert(age>=0&&age<900);assert(r.number>p.ancestor&&r.number-p.ancestor<=96);
  rows.push({step,anchor:p.ancestor,block:r.number,referenceUTC:new Date(p.anchorTime*1000).toISOString(),deadlineUTC:new Date(p.until*1000).toISOString(),includedUTC:new Date(r.time*1000).toISOString(),ageSeconds:age,remainingSeconds:p.until-r.time});
 }
 const elapsed=data('execute').record.time-data('approve').record.time;
 assert.deepEqual([...rows.map(k=>k.ageSeconds),elapsed],[336,420,432]);
 assert(elapsed>0&&elapsed<1800);
 return {scope:'Historical calls only. Desk computes reference plus 900 seconds. Contract checks submitted expiry and recent hash. Approval lasts 1800 seconds.',rows,elapsed};
}
