import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=new URL('../../',import.meta.url);
const {Interface,Transaction,keccak256}=createRequire(new URL('BCU-Day1/package.json',root))('ethers');
const read=n=>fs.readFileSync(new URL(n,root),'utf8'),json=n=>JSON.parse(read(n)),eq=assert.deepStrictEqual;
const audit='Evidence/Unified-Audit/',pub=n=>json('Sepolia/15-signed-backing/'+n+'.json');
const session=json(audit+'session.json'),z=pub('replay'),[dep,ap,ex]=z.records;
eq(session.batch,z.batch);
const rows=Object.fromEntries(session.records.map(r=>[r.stage,r]));
const contains=(str,...args)=>args.forEach(t=>assert(str.includes(String(t)),String(t)));
const output=k=>{const r=rows[k];eq(r.exit,0);assert(r.codeExcerpt);return r.outputExcerpt};
contains(output('initial'),dep.transactionHash,z.gate,z.token,"'liveLimit', 75n","'cumulative', 0n");
for(const [name,k,rec] of [['approve','award',ap],['execute','decode',ex]]){
 const src=pub(name),p=src.pin.proposal,txt=output(k),review=rows[name==='approve'?'approval-review':'execution-review'];
 assert(Date.parse(rows[k].turnEndUTC)<=Date.parse(review.turnEndUTC)&&Date.parse(review.turnEndUTC)<rec.time*1000);
 contains(review.agentExcerpt,name+'Alice','0.003');
 contains(txt,z.request,z.gate,z.recipient,p.maximumWei,name+'Alice');
 eq(p.maximumWei,'3000000000000000');eq(p.from,z.issuer);eq(p.to,z.gate);eq(p.value,0);
 eq(p.request,z.request);eq(p.intent,z.intent);
 const {type,chainId,nonce,to,value,data,gasLimit,maxFeePerGas,maxPriorityFeePerGas,accessList}=p;
 eq(Transaction.from({type,chainId,nonce,to,value,data,gasLimit,maxFeePerGas,maxPriorityFeePerGas,accessList}).unsignedHash,p.unsignedHash);
 eq(p.nonce,rec.nonce);eq(rec.transactionHash,src.pin.hash);
 if(name==='approve'){
 contains(txt,p.unsignedHash,z.intent,dep.transactionHash,"'base': 12, 'reward': 8","'nonce': 15",p.until);
 assert(Date.parse(rows.scope.turnEndUTC)<ap.time*1000);
 }else{
 contains(txt,ap.hash,p.data.slice(0,10),'[ 12, 8 ]','nonce: 16',new Date(p.until*1000).toISOString());
 eq('0x'+p.data.slice(74,138),ap.hash);eq('0x'+p.data.slice(10,74),z.intent);
 const g=output('estimates');contains(g,p.unsignedHash,'16 16');
 for(const key of ['first','second']){const q=src.machine[key];eq(q.checks.length,3);contains(g,key+' '+q.head.number+' ['+q.checks.map(x=>x.gas).join(', ')+']')}
 assert(Date.parse(rows.estimates.turnEndUTC)<ex.time*1000);
 }
 const post=output(name==='approve'?'approved':'issued');
 contains(post,rec.transactionHash,rec.hash,rec.number,...rec.events);
 const before=name==='approve';contains(post,'used  '+(!before),'balanceOf 101 '+(before?0:12)+'n','balanceOf 102 '+(before?0:8)+'n','cumulative  '+(before?0:20)+'n');
 eq(Object.keys(src.logs).sort(),['nodies','publicnode','tenderly']);
 for(const logs of Object.values(src.logs)){
 const rc=logs.find(x=>x.request.method==='eth_getTransactionReceipt'&&x.response?.result)?.response.result;
 eq(rc.transactionHash,rec.transactionHash);eq(rc.blockHash,rec.hash);eq(Number(rc.status),1);eq(Number(rc.blockNumber),rec.number);
 }
}
assert(Date.parse(rows.approved.turnEndUTC)<ex.time*1000);contains(rows.reconciled.agentExcerpt,ex.transactionHash,ap.transactionHash,'12/8');
console.log('PASS session excerpts, proposed envelopes, approval reference and three archived receipt sets');
const path='Sepolia/03-rejection/',rpc=path+'rpc-20261223T215829156450Z/',v=json(rpc+'verified.json');
const preview=read(path+'01-wallet-preview.txt'),cancel=read(path+'02-wallet-rejection.txt');
contains(preview,v.issuer,v.contract,v.alice,'12,398,863');contains(cancel,'钱包已拒绝请求','已取消','12 Base','8 Reward');
const later=json('Sepolia/04-proposal/proposal.json');eq(later.request,v.request);eq(later.contract,v.contract);assert(later.block>12398882);
const iface=new Interface(['function used(bytes32)','function balanceOf(address,uint256)','function cumulative()','function issuer()']);
const code=[];
for(const provider of ['publicnode','drpc']){
 function lookup(file){
 const x=json(rpc+provider+'-'+file+'.json');
 eq(new URL(x.url).hostname,provider==='publicnode'?'ethereum-sepolia-rpc.publicnode.com':'sepolia.drpc.org');
 const answers=x.attempts.filter(t=>Number(t.http)===200).flatMap(t=>t.results||[]);
 return (method,params)=>{const req=x.requests.filter(r=>r.method===method&&JSON.stringify(r.params)===JSON.stringify(params));eq(req.length,1);
 const a=answers.filter(t=>t.id===req[0].id&&!t.error);eq(a.length,1);return a[0].result};
 }
 eq(Number(lookup('head')('eth_chainId',[])),11155111);
 const check=lookup('check');for(const p of ['latest','pending'])eq(Number(check('eth_getTransactionCount',[v.issuer,p])),9);
 eq(v.snapshots.map(x=>x.block),[12398863,12398882]);
 for(const s of v.snapshots){
 const tag='0x'+s.block.toString(16),q=lookup(tag);
 for(const f of [q,check])eq(f('eth_getBlockByNumber',[tag,false]).hash,s.hash);
 eq(Number(q('eth_getTransactionCount',[v.issuer,tag])),9);
 code.push(keccak256(q('eth_getCode',[v.contract,tag])));
 const call=(fn,...args)=>q('eth_call',[{to:v.contract,data:iface.encodeFunctionData(fn,args)},tag]);
 eq(BigInt(call('issuer')),BigInt(v.issuer));eq(BigInt(call('used',v.request)),0n);eq(BigInt(call('cumulative')),0n);
 for(const id of [101,102])eq(BigInt(call('balanceOf',v.alice,id)),0n);
 }
 eq(lookup('logs')('eth_getLogs',[{address:v.contract,fromBlock:'0xbd3110',toBlock:'0xbd3122'}]),[]);
}
eq(new Set(code).size,1);eq(code[0].toLowerCase(),later.runtimeHash.toLowerCase());
console.log('PASS G1-03 refusal text, two endpoint states, unchanged nonce and no contract logs in (12398863,12398882]');
const old=json('Sepolia/13-approved-issuance/05-chain-replay.json').transactions;
eq(old.map(t=>t.post),[[20,75,1,12,8],[49,75,1,12,17],[75,75,1,12,14]]);
eq(json('Sepolia/14-controlled-demo/attest-reconciled-12416781.json').advanceAllowed,false);
const test=json('Evidence/Integration/results.json'),batch=json('BCU-Day1/signed-backing/batch.json');
eq(test.request,z.request);eq(test.original.snapshots,test.fixture.snapshots.slice(0,-1));
const end=test.fixture.snapshots.at(-1);eq(end.stage,'delivery');eq(end.values,[12,3,0,2750,7250,20,5,28000,2000,0,0,5]);
const opening=Date.parse(batch.bookEnd)/1000;
eq(test.fixture.trace.slice(-3).map(t=>[t.epoch-opening,t.observed]),[[17999,'too early'],[18000,'success'],[18012,'inactive']]);
contains(read('BCU-Day1/LocalControls/lifecycle/Lifecycle.sol'),'_now()<bookEnd,"booking closed"');
eq(z.issued,20);eq(z.remaining,55);eq(z.issued-end.values[6],15);
console.log('PASS separate totals 75 and 20. Local delivery: 15 on ledger, booking closed, GBP 20 credited and 280 held.');
const notice=execFileSync(process.execPath,[fileURLToPath(new URL('Notice/review.mjs',import.meta.url)),'verify'],{encoding:'utf8'});
contains(notice,'match true');console.log(notice.trim());
