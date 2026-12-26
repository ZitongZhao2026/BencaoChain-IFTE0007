// Offline only. No wallet, public RPC, signing, transaction, or deployment.
// Compare the regrouped read on identical code and storage in a zero-account memory EVM.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import ganache from 'ganache';
import {concat,dataLength} from 'ethers';
import {renewalViews} from './renewal-views.mjs';
import {d,views} from './assess.mjs';
const j=f=>JSON.parse(fs.readFileSync(new URL('synced-approval/'+f,import.meta.url)));
const a=j('reads/archive.json'),b=j('session/03-presentation-check.json'),r=j('session/04-wallet-result.json');
assert.equal(r.status,'REJECTED');assert.equal(r.hash,null);
const vm=ganache.provider({wallet:{totalAccounts:0},logging:{quiet:true},chain:{hardfork:'shanghai',chainId:31337}});
try{
 const read=v=>vm.request({method:'eth_call',params:[v.input,'latest',{[d.t]:{code:d.tokenCode}}]});
 const old=[];
 for(const view of views.slice(0,5))old.push(await read(view));
 const grouped=await read(renewalViews[0]);
 assert.equal(grouped,concat(old));assert.equal(dataLength(grouped),79*32);
 assert.equal(renewalViews[0].expected,concat(views.slice(0,5).map(x=>x.expected)));
 assert.deepEqual(renewalViews[1],views[5]);
 const start=a.startsAt,stamp=a.rounds[0].anchor.timestamp*1000;
 const initial=a.observed.expiresMs;
 assert(initial-b.timeMs===15889);
 const firstExtra=Math.min(start+120000,stamp+120000,b.timeMs+30000);
 // Estimate based on a next-slot final comparison. No live latency is promised.
 const at1=b.timeMs+12000,at2=at1+12000;
 const laterBaseline=a.rounds[0].began+24000;
 const last=Math.min(start+120000,stamp+24000+120000,at1+30000);
 assert(at1<initial&&at2<firstExtra&&at1-laterBaseline>=61000&&last>firstExtra&&last<=start+120000);
 console.log(JSON.stringify({scope:'Offline only. Unpopulated storage, identical code. No live confirmation or execution.',matchedRegroupedBytes:dataLength(grouped),serviceGetters:71,unchangedGateGetters:19,previousRejectionUTC:new Date(r.timeMs).toISOString(),measuredInitialMs:initial-b.timeMs,assumedUpdateMs:[12000,24000],projectedWindowsMs:[initial,firstExtra,last].map(x=>x-b.timeMs),assumption:'Same start phase, regular blocks and two completed checks each 12 seconds apart. No credit before all checks pass.'},null,2));
}finally{await vm.disconnect()}
