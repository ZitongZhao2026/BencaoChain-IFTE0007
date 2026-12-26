// Replays public records by default. No wallet, signer or write RPC.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {AbiCoder,Interface,Transaction,getAddress,keccak256,toQuantity as hex,ZeroAddress} from 'ethers';
import {setTimeout as wait} from 'node:timers/promises';
const folder=new URL('../Sepolia/13-approved-issuance/',import.meta.url);
const json=f=>JSON.parse(fs.readFileSync(new URL(f,folder)));
const p=json('../04-proposal/proposal.json'), a=json('02-human-approval.json'), one=json('03-verified-receipt.json'), all=json('04-multi-holder-issuance.json');
const calls=[{...one,recipientAddress:p.alice,requestId:p.request,base101:12,reward102:8},...all.newIssuanceTransactions];
const api=new Interface(['function '+p.method,'function used(bytes32) view returns(bool)','function cumulative() view returns(uint256)','function liveLimit() view returns(uint256)','function balanceOf(address,uint256) view returns(uint256)','event Issued(bytes32 indexed request,address indexed holder,uint256 base,uint256 reward)','event TransferSingle(address indexed operator,address indexed from,address indexed to,uint256 id,uint256 value)']);
const sources={publicnode:'ethereum-sepolia-rpc.publicnode.com',nodies:'ethereum-sepolia-public.nodies.app',tenderly:'sepolia.gateway.tenderly.co'};
const live=process.argv[2]==='--public-reads';
assert(!p.executionAuthorized&&a.executionAuthorized&&a.targetContract===p.contract&&a.recipient===p.alice&&a.approverAddress===p.issuer&&a.request===p.request&&a.callDigest===p.callDigest&&p.method===a.method);
assert.deepEqual(a.allocation,{base101:12,reward102:8});assert.equal(keccak256(AbiCoder.defaultAbiCoder().encode(['string','uint256','address','address','uint256','bytes'],['BCU/G1-03/issue',11155111,p.issuer,p.contract,0,p.calldata])),p.callDigest);
const address=(a,b)=>assert.equal(getAddress(a),getAddress(b));
async function verify(name){
 const file='public-'+name+'.json', raw=live&&name==='nodies'?[]:json(file);let seq=0;
 async function read(method,...params){
  const request={jsonrpc:'2.0',id:++seq,method,params};
  if(!live||name!=='nodies'){let e=raw[seq-1];assert.deepEqual(e.request,request);return e.response.result}
  for(let i=0;i<3;i++){
   await wait(i?1500*i:method==='eth_call'?1050:225);
   try{
    const res=await fetch('https://'+sources[name]+'/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(request),redirect:'error',signal:AbortSignal.timeout(11000)});
    const response=await res.json();assert(res.ok&&response.id===seq&&response.result!=null&&!response.error,JSON.stringify(response.error));
    raw.push({request,response});return response.result
   }catch(e){console.error(name,seq,e.message);if(i===2)throw e}
  }
 }
 const out=[];
 try{
 assert.equal(await read('eth_chainId'),'0xaa36a7');
 let total=0;
 for(const [i,x] of calls.entries()){
  const h=x.txHash,b=hex(x.blockNumber),before=hex(x.blockNumber-1);
  const tx=await read('eth_getTransactionByHash',h),r=await read('eth_getTransactionReceipt',h);
  const blk=await read('eth_getBlockByNumber',b,false),prev=await read('eth_getBlockByNumber',before,false);
  assert.equal(tx.hash,h);assert.equal(r.transactionHash,h);assert.equal(tx.blockHash,blk.hash);assert.equal(r.blockHash,blk.hash);
  assert.equal(blk.transactions[Number(r.transactionIndex)],h);assert.equal(blk.parentHash,prev.hash);
  assert.equal(r.status,'0x1');assert.equal(b,r.blockNumber);assert.equal(b,tx.blockNumber);assert.equal(Number(r.gasUsed),Number(x.gasUsed));assert.equal(tx.value,'0x0');
  const sig=Transaction.from({chainId:tx.chainId,nonce:Number(tx.nonce),type:Number(tx.type),data:tx.input,to:tx.to,value:tx.value,gasLimit:tx.gas,maxFeePerGas:tx.maxFeePerGas,maxPriorityFeePerGas:tx.maxPriorityFeePerGas,accessList:tx.accessList,signature:{r:tx.r,s:tx.s,yParity:Number(tx.yParity??tx.v)}});
  assert.equal(sig.hash,h);assert.equal(sig.chainId,11155111n);address(sig.from,p.issuer);address(tx.from,p.issuer);address(tx.to,p.contract);
  const data=api.encodeFunctionData('issue',[x.recipientAddress,x.base101,x.reward102,x.requestId,...p.args.slice(4)]);
  assert.equal(tx.input,data);if(!i)assert.equal(data,p.calldata);
  const event=r.logs.map(l=>{address(l.address,p.contract);return api.parseLog(l)});
  assert.equal(event.length,3);
  for(const [idx,qty] of [x.base101,x.reward102].entries()){
    const e=event[idx];assert.equal(e.name,'TransferSingle');address(e.args[0],p.issuer);address(e.args[1],ZeroAddress);address(e.args[2],x.recipientAddress);assert.equal(Number(e.args[3]),101+idx);assert.equal(Number(e.args[4]),Number(qty))
  }
  assert.equal(event[2].name,'Issued');assert.equal(event[2].args[0],x.requestId);address(event[2].args[1],x.recipientAddress);assert.equal(Number(event[2].args[2]),Number(x.base101));assert.equal(Number(event[2].args[3]),Number(x.reward102));
  if(name==='nodies'){
   out.push({hash:h,block:x.blockNumber,gas:Number(r.gasUsed),time:new Date(Number(blk.timestamp)*1000).toISOString()});
   continue;
  }
  assert.equal(keccak256(await read('eth_getCode',p.contract,b)),p.runtimeHash);
  const values=async(tag,name,args=[])=>Number(api.decodeFunctionResult(name,await read('eth_call',{to:p.contract,data:api.encodeFunctionData(name,args)},tag))[0]);
  const state=async t=>[await values(t,'cumulative'),await values(t,'liveLimit'),await values(t,'used',[x.requestId]),await values(t,'balanceOf',[x.recipientAddress,101]),await values(t,'balanceOf',[x.recipientAddress,102])];
  const pre=await state(before);assert.deepEqual(pre,[total,75,0,0,0]);total+=Number(x.base101)+Number(x.reward102);
  const post=await state(b);assert.deepEqual(post,[total,75,1,Number(x.base101),Number(x.reward102)]);
  const time=new Date(Number(blk.timestamp)*1000).toISOString();
  if(!i)assert(Date.parse(a.approvedAtUTC)<Date.parse(time));
  assert(Date.parse(time)<Date.parse(p.issueBefore));
  out.push({hash:h,block:x.blockNumber,time,prior:x.blockNumber-1,pre,post,gas:Number(r.gasUsed),feeWei:String(BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice))});
  if(i===2)for(const who of all.allParticipantBalances)for(const id of [101,102])assert.equal(await values(b,'balanceOf',[who.address,id]),Number(who[id===101?'base101':'reward102']));
 }
 if(name!=='nodies')assert.equal(total,75);assert.equal(raw.length,seq);return out;
 } finally {if(live&&name==='nodies')fs.writeFileSync(new URL(file,folder),JSON.stringify(raw)+'\n',{flag:'wx'})}
}
const results=await Promise.allSettled(Object.keys(sources).map(verify));
for(const e of results)if(e.status==='rejected')console.error(String(e.reason).slice(0,240),e.reason.stack.split('\n').find(x=>x.includes('verify-issuance')));
const success=results.filter(e=>e.status==='fulfilled');assert.equal(success.length,3);
assert.deepEqual(results[0].value,results[2].value);assert.deepEqual(results[1].value,results[0].value.map(({hash,block,gas,time})=>({hash,block,gas,time})));
console.log(JSON.stringify({chain:11155111,receiptProviders:Object.keys(sources),stateProviders:["publicnode","tenderly"],aliceLocalRecord:a.approvedAtUTC,columns:['cumulative','limit','request used','recipient Base','recipient Reward'],transactions:success[0].value},null,2));
