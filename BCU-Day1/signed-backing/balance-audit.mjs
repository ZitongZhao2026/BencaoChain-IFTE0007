import fs from 'node:fs';
import assert from 'node:assert/strict';
import {dataSlice,toQuantity} from 'ethers';
import {lifecycle,handoff,roles} from './prepare.mjs';
import {d,restore} from './desk/stages.mjs';
import {checkState,steps} from './desk/policy.mjs';
import {observation} from './observe.mjs';
const get=k=>JSON.parse(fs.readFileSync(new URL('../../Sepolia/15-signed-backing/'+k+'.json',import.meta.url)));
const archive=steps.map(get);
const {AbiCoder}=await import('ethers');
const {creation}=await import('./prepare.mjs');
const {statement}=await import('./statement.mjs');
const data=archive[0].pin.proposal.data;
assert(data.startsWith(creation));
const [until,signature]=AbiCoder.defaultAbiCoder().decode(['uint256','bytes'],'0x'+data.slice(creation.length));
const ctx=await restore(archive,{...statement(Number(until)),signature});
const [,approval,issue]=ctx.completed;
const output={batch:ctx.batch,network:11155111,recipient:roles.alice,request:d.request,approvalBlock:approval.number,issueBlock:issue.number,elapsedSeconds:issue.time-approval.time,observations:{}};
for(const [name,log] of Object.entries(archive[2].logs)){
 const pair={};output.observations[name]=pair;
 for(const [state,n] of [['approved',issue.number-1],['issued',issue.number]]){
  const view=observation(d,state,approval);
  const row=log.find(r=>!r.error&&r.request.method==='eth_call'&&r.request.params[1]===toQuantity(n)&&r.request.params[0].data===view.input.data);
  assert(row);const actual=row.response.result;assert.equal(actual,view.expected);let offset=0;
  const out=pair[state]={block:n};const fields=checkState(d,state,approval);assert.equal(fields.length,93);
  for(const field of fields){
   const len=(field.expected.length-2)/2;
   const bytes=dataSlice(actual,offset,offset+len);offset+=len;
   const v=(field.to===d.t?lifecycle:handoff).decodeFunctionResult(field.fn,bytes)[0];
   if(['liveLimit','cumulative','phase','escrow','burned','approvalBlock','expires'].includes(field.fn))out[field.fn]=Number(v);
   if(field.fn==='used')out.used=v;
   if(field.fn==='balanceOf'&&field.args[0]===roles.alice)out['token'+field.args[1]]=Number(v);
  }
  assert.equal(offset,(actual.length-2)/2);out.available=out.liveLimit-out.cumulative;
  assert.equal(out.approvalBlock,approval.number);assert.equal(out.used,state==='issued');
  assert.equal(out.token101,state==='issued'?12:0);assert.equal(out.token102,state==='issued'?8:0);
 }
}
assert.equal(Object.keys(output.observations).length,3);
for(const x of Object.values(output.observations))assert.deepEqual(x,output.observations.publicnode);
console.log(JSON.stringify(output,null,2));
