import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {id,Interface,AbiCoder,keccak256,toQuantity,verifyTypedData,TypedDataEncoder,isHexString,ZeroHash,ZeroAddress} from 'ethers';
function must(ok,m){if(!ok)throw Error(m)}
const sec=t=>Date.parse(t)/1000;
const a={expires:"2027-01-04T00:00:00Z",asOf:"2026-12-20T11:00:00Z"},b={issuanceCutoff:"2027-01-02T12:00:00Z"};
function freshness(t){must(Number.isSafeInteger(t)&&t>=sec(a.asOf)&&t<sec(b.issuanceCutoff),'batch window')}
const iface=new Interface([{"type":"constructor","stateMutability":"undefined","payable":false,"inputs":[{"type":"address","name":"n"},{"type":"address","name":"v"},{"type":"address[4]","name":"holders"},{"type":"bytes32","name":"digest"},{"type":"uint256[4]","name":"ends"},{"type":"uint256","name":"buyerCash"}]},{"type":"error","name":"ERC1155InsufficientBalance","inputs":[{"type":"address","name":"sender"},{"type":"uint256","name":"balance"},{"type":"uint256","name":"needed"},{"type":"uint256","name":"tokenId"}]},{"type":"error","name":"ERC1155InvalidApprover","inputs":[{"type":"address","name":"approver"}]},{"type":"error","name":"ERC1155InvalidArrayLength","inputs":[{"type":"uint256","name":"idsLength"},{"type":"uint256","name":"valuesLength"}]},{"type":"error","name":"ERC1155InvalidOperator","inputs":[{"type":"address","name":"operator"}]},{"type":"error","name":"ERC1155InvalidReceiver","inputs":[{"type":"address","name":"receiver"}]},{"type":"error","name":"ERC1155InvalidSender","inputs":[{"type":"address","name":"sender"}]},{"type":"error","name":"ERC1155MissingApprovalForAll","inputs":[{"type":"address","name":"operator"},{"type":"address","name":"owner"}]},{"type":"error","name":"ReentrancyGuardReentrantCall","inputs":[]},{"type":"event","anonymous":false,"name":"ApprovalForAll","inputs":[{"type":"address","name":"account","indexed":true},{"type":"address","name":"operator","indexed":true},{"type":"bool","name":"approved","indexed":false}]},{"type":"event","anonymous":false,"name":"Cancelled","inputs":[{"type":"uint256","name":"booking","indexed":true}]},{"type":"event","anonymous":false,"name":"Confirmed","inputs":[{"type":"uint256","name":"booking","indexed":true},{"type":"address","name":"holder","indexed":true},{"type":"uint256","name":"token","indexed":false},{"type":"uint256","name":"qty","indexed":false},{"type":"uint256","name":"centre","indexed":false}]},{"type":"event","anonymous":false,"name":"Evidence","inputs":[{"type":"bytes32","name":"digest","indexed":true},{"type":"uint256","name":"cap","indexed":false},{"type":"uint256","name":"expiry","indexed":false}]},{"type":"event","anonymous":false,"name":"Fulfilled","inputs":[{"type":"uint256","name":"booking","indexed":true},{"type":"bytes32","name":"meter","indexed":true},{"type":"uint256","name":"qty","indexed":false},{"type":"uint256","name":"payment","indexed":false}]},{"type":"event","anonymous":false,"name":"Issued","inputs":[{"type":"bytes32","name":"request","indexed":true},{"type":"address","name":"holder","indexed":true},{"type":"uint256","name":"base","indexed":false},{"type":"uint256","name":"reward","indexed":false}]},{"type":"event","anonymous":false,"name":"Listed","inputs":[{"type":"uint256","name":"lot","indexed":true},{"type":"address","name":"seller","indexed":true},{"type":"uint256","name":"qty","indexed":false},{"type":"uint256","name":"price","indexed":false}]},{"type":"event","anonymous":false,"name":"Settled","inputs":[{"type":"uint256","name":"lot","indexed":true},{"type":"address","name":"buyer","indexed":true},{"type":"uint256","name":"qty","indexed":false},{"type":"uint256","name":"amount","indexed":false}]},{"type":"event","anonymous":false,"name":"TransferBatch","inputs":[{"type":"address","name":"operator","indexed":true},{"type":"address","name":"from","indexed":true},{"type":"address","name":"to","indexed":true},{"type":"uint256[]","name":"ids"},{"type":"uint256[]","name":"values"}]},{"type":"event","anonymous":false,"name":"TransferSingle","inputs":[{"type":"address","name":"operator","indexed":true},{"type":"address","name":"from","indexed":true},{"type":"address","name":"to","indexed":true},{"type":"uint256","name":"id","indexed":false},{"type":"uint256","name":"value","indexed":false}]},{"type":"event","anonymous":false,"name":"URI","inputs":[{"type":"string","name":"value","indexed":false},{"type":"uint256","name":"id","indexed":true}]},{"type":"event","anonymous":false,"name":"Withdrawn","inputs":[{"type":"uint256","name":"lot","indexed":true}]},{"type":"function","name":"BASE","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"REWARD","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"attest","constant":false,"payable":false,"inputs":[{"type":"uint256[4]","name":"hours_"},{"type":"uint256[4]","name":"margin"},{"type":"uint256","name":"funds"},{"type":"bytes32","name":"digest"},{"type":"uint256","name":"expiry"}],"outputs":[]},{"type":"function","name":"award","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"address","name":""}],"outputs":[{"type":"uint256","name":"base"},{"type":"uint256","name":"reward"},{"type":"bool","name":"claimed"}]},{"type":"function","name":"balanceOf","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"address","name":"account"},{"type":"uint256","name":"id"}],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"balanceOfBatch","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"address[]","name":"accounts"},{"type":"uint256[]","name":"ids"}],"outputs":[{"type":"uint256[]","name":""}]},{"type":"function","name":"bonds","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"uint256","name":""}],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"book","constant":false,"payable":false,"inputs":[{"type":"uint256","name":"token"},{"type":"uint256","name":"qty"},{"type":"uint256","name":"centre"}],"outputs":[{"type":"uint256","name":"booking"}]},{"type":"function","name":"bookEnd","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"bookings","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"uint256","name":""}],"outputs":[{"type":"address","name":"holder"},{"type":"uint256","name":"token"},{"type":"uint256","name":"qty"},{"type":"uint256","name":"centre"},{"type":"uint256","name":"state"},{"type":"uint256","name":"confirmedAt"}]},{"type":"function","name":"burned","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"buy","constant":false,"payable":false,"inputs":[{"type":"uint256","name":"lot"},{"type":"uint256","name":"amount"}],"outputs":[]},{"type":"function","name":"cancel","constant":false,"payable":false,"inputs":[{"type":"uint256","name":"booking"}],"outputs":[]},{"type":"function","name":"cancelEnd","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"capacity","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"uint256","name":""}],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"cash","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"address","name":""}],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"cumulative","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"deliver","constant":false,"payable":false,"inputs":[{"type":"uint256","name":"booking"},{"type":"uint256","name":"centre"},{"type":"uint256","name":"qty"},{"type":"bytes32","name":"meter"}],"outputs":[]},{"type":"function","name":"delivered","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"uint256","name":""}],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"deliveryEnd","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"eligible","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"address","name":""}],"outputs":[{"type":"bool","name":""}]},{"type":"function","name":"escrow","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"free","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"address","name":"owner"},{"type":"uint256","name":"token"}],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"isApprovedForAll","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"address","name":"account"},{"type":"address","name":"operator"}],"outputs":[{"type":"bool","name":""}]},{"type":"function","name":"issue","constant":false,"payable":false,"inputs":[{"type":"address","name":"who"},{"type":"uint256","name":"base"},{"type":"uint256","name":"reward"},{"type":"bytes32","name":"req"},{"type":"bytes32","name":"awardsHash"},{"type":"bytes32","name":"proofHash"},{"type":"uint256","name":"version"},{"type":"uint256","name":"deadline"}],"outputs":[]},{"type":"function","name":"issuer","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"address","name":""}]},{"type":"function","name":"list","constant":false,"payable":false,"inputs":[{"type":"uint256","name":"token"},{"type":"uint256","name":"qty"},{"type":"uint256","name":"price"}],"outputs":[{"type":"uint256","name":"lot"}]},{"type":"function","name":"liveLimit","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"locked","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"address","name":""},{"type":"uint256","name":""}],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"lots","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"uint256","name":""}],"outputs":[{"type":"address","name":"seller"},{"type":"uint256","name":"qty"},{"type":"uint256","name":"price"},{"type":"bool","name":"open"}]},{"type":"function","name":"metered","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"bytes32","name":""}],"outputs":[{"type":"bool","name":""}]},{"type":"function","name":"nextBooking","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"nextLot","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"paid","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"uint256","name":""}],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"paused","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"bool","name":""}]},{"type":"function","name":"pendingRelease","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"uint256","name":""}],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"proof","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"bytes32","name":""}]},{"type":"function","name":"reserved","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"uint256","name":""}],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"safeBatchTransferFrom","constant":true,"stateMutability":"pure","payable":false,"inputs":[{"type":"address","name":""},{"type":"address","name":""},{"type":"uint256[]","name":""},{"type":"uint256[]","name":""},{"type":"bytes","name":""}],"outputs":[]},{"type":"function","name":"safeTransferFrom","constant":true,"stateMutability":"pure","payable":false,"inputs":[{"type":"address","name":""},{"type":"address","name":""},{"type":"uint256","name":""},{"type":"uint256","name":""},{"type":"bytes","name":""}],"outputs":[]},{"type":"function","name":"schedule","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"bytes32","name":""}]},{"type":"function","name":"setApprovalForAll","constant":false,"payable":false,"inputs":[{"type":"address","name":"operator"},{"type":"bool","name":"approved"}],"outputs":[]},{"type":"function","name":"setPaused","constant":false,"payable":false,"inputs":[{"type":"bool","name":"p"}],"outputs":[]},{"type":"function","name":"supportsInterface","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"bytes4","name":"interfaceId"}],"outputs":[{"type":"bool","name":""}]},{"type":"function","name":"tradeEnd","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"uri","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"uint256","name":""}],"outputs":[{"type":"string","name":""}]},{"type":"function","name":"used","constant":true,"stateMutability":"view","payable":false,"inputs":[{"type":"bytes32","name":""}],"outputs":[{"type":"bool","name":""}]},{"type":"function","name":"validUntil","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"uint256","name":""}]},{"type":"function","name":"verifier","constant":true,"stateMutability":"view","payable":false,"inputs":[],"outputs":[{"type":"address","name":""}]},{"type":"function","name":"withdraw","constant":false,"payable":false,"inputs":[{"type":"uint256","name":"lot"}],"outputs":[]}]);
const encoder=AbiCoder.defaultAbiCoder();
const digest=(types,values)=>keccak256(encoder.encode(types,values));
const callHash=t=>digest(['string','uint256','address','address','uint256','bytes'],
  ['BCU/G1-03/'+t.stage,t.chainId,t.from,t.to??ZeroAddress,t.value,t.data]);
const p={"mode":"UNSIGNED_REVIEW_ONLY","chainId":11155111,"r":{"nct":"0x9b6e09EAff847d20f299BE6824fEa336931A06DB","verifier":"0xfF91779312F2bd0A21c6878C0B5EFf33aD2dd768","alice":"0xd000291F6B839C51D9581cDb277E602D240fCcf3","chen":"0x3BB0218cEfC019411fF4a794ba631AEe849E872b","david":"0x12D2c18B32CA3280fe81A912FC8197281828c31f","bob":"0x51eB393d83A197b488A286D8b0E71C2d73dc046f"},"nonce":8,"target":"0x4600FA8b5ED2FfcFE04D976972242af8Db4431da","schedule":"0xecc966ff1e09266118d164b6f2f5c64aae4198808f6a8672ca9952e2c45fb2bf","proof":"0x071dbeffc202e42ff57aa177b3e936c1f13a3af1f0a443930ed96fb03b11a678","request":"0x0475991ebd74a2b3b0ac2dab6d1493046e437c3e873e0a1a132b6445334b00ff","coverage":{"qualified":[25,25,25,25],"reserve":25,"available":75,"funded":75,"limit":75},"runtimeHash":"0xbd1fc26b0b81a43ff2b1186ded0a85aeca2a75f32556246e20d9f97117390988","executionAuthorized":false,"calls":{"issue":{"stage":"issue","chainId":11155111,"from":"0x9b6e09EAff847d20f299BE6824fEa336931A06DB","to":"0x4600FA8b5ED2FfcFE04D976972242af8Db4431da","value":"0","data":"0x050d1278000000000000000000000000d000291f6b839c51d9581cdb277e602d240fccf3000000000000000000000000000000000000000000000000000000000000000c00000000000000000000000000000000000000000000000000000000000000080475991ebd74a2b3b0ac2dab6d1493046e437c3e873e0a1a132b6445334b00ffecc966ff1e09266118d164b6f2f5c64aae4198808f6a8672ca9952e2c45fb2bf071dbeffc202e42ff57aa177b3e936c1f13a3af1f0a443930ed96fb03b11a6780000000000000000000000000000000000000000000000000000000000000001000000000000000000000000000000000000000000000000000000006b38e6c0","digest":"0xf7bec411bec6113fc6e77197a4d4bca7b7ff56f54171edb6468458cf1835528d"}}};
const queries=()=>[["issuer","issuer",[]],["verifier","verifier",[]],["schedule","schedule",[]],["tradeEnd","tradeEnd",[]],["cancelEnd","cancelEnd",[]],["bookEnd","bookEnd",[]],["deliveryEnd","deliveryEnd",[]],["validUntil","validUntil",[]],["proof","proof",[]],["liveLimit","liveLimit",[]],["paused","paused",[]],["cumulative","cumulative",[]],["escrow","escrow",[]],["burned","burned",[]],["nextLot","nextLot",[]],["nextBooking","nextBooking",[]],["BASE","BASE",[]],["REWARD","REWARD",[]],["requestUsed","used",["0x0475991ebd74a2b3b0ac2dab6d1493046e437c3e873e0a1a132b6445334b00ff"]],["alice.eligible","eligible",["0xd000291F6B839C51D9581cDb277E602D240fCcf3"]],["alice.award","award",["0xd000291F6B839C51D9581cDb277E602D240fCcf3"]],["alice.cash","cash",["0xd000291F6B839C51D9581cDb277E602D240fCcf3"]],["alice.balanceOf.101","balanceOf",["0xd000291F6B839C51D9581cDb277E602D240fCcf3",101]],["alice.locked.101","locked",["0xd000291F6B839C51D9581cDb277E602D240fCcf3",101]],["alice.balanceOf.102","balanceOf",["0xd000291F6B839C51D9581cDb277E602D240fCcf3",102]],["alice.locked.102","locked",["0xd000291F6B839C51D9581cDb277E602D240fCcf3",102]],["A.capacity","capacity",[0]],["A.bonds","bonds",[0]],["A.reserved","reserved",[0]],["A.delivered","delivered",[0]],["A.paid","paid",[0]],["A.pendingRelease","pendingRelease",[0]],["chen.eligible","eligible",["0x3BB0218cEfC019411fF4a794ba631AEe849E872b"]],["chen.award","award",["0x3BB0218cEfC019411fF4a794ba631AEe849E872b"]],["chen.cash","cash",["0x3BB0218cEfC019411fF4a794ba631AEe849E872b"]],["chen.balanceOf.101","balanceOf",["0x3BB0218cEfC019411fF4a794ba631AEe849E872b",101]],["chen.locked.101","locked",["0x3BB0218cEfC019411fF4a794ba631AEe849E872b",101]],["chen.balanceOf.102","balanceOf",["0x3BB0218cEfC019411fF4a794ba631AEe849E872b",102]],["chen.locked.102","locked",["0x3BB0218cEfC019411fF4a794ba631AEe849E872b",102]],["B.capacity","capacity",[1]],["B.bonds","bonds",[1]],["B.reserved","reserved",[1]],["B.delivered","delivered",[1]],["B.paid","paid",[1]],["B.pendingRelease","pendingRelease",[1]],["david.eligible","eligible",["0x12D2c18B32CA3280fe81A912FC8197281828c31f"]],["david.award","award",["0x12D2c18B32CA3280fe81A912FC8197281828c31f"]],["david.cash","cash",["0x12D2c18B32CA3280fe81A912FC8197281828c31f"]],["david.balanceOf.101","balanceOf",["0x12D2c18B32CA3280fe81A912FC8197281828c31f",101]],["david.locked.101","locked",["0x12D2c18B32CA3280fe81A912FC8197281828c31f",101]],["david.balanceOf.102","balanceOf",["0x12D2c18B32CA3280fe81A912FC8197281828c31f",102]],["david.locked.102","locked",["0x12D2c18B32CA3280fe81A912FC8197281828c31f",102]],["C.capacity","capacity",[2]],["C.bonds","bonds",[2]],["C.reserved","reserved",[2]],["C.delivered","delivered",[2]],["C.paid","paid",[2]],["C.pendingRelease","pendingRelease",[2]],["bob.eligible","eligible",["0x51eB393d83A197b488A286D8b0E71C2d73dc046f"]],["bob.award","award",["0x51eB393d83A197b488A286D8b0E71C2d73dc046f"]],["bob.cash","cash",["0x51eB393d83A197b488A286D8b0E71C2d73dc046f"]],["bob.balanceOf.101","balanceOf",["0x51eB393d83A197b488A286D8b0E71C2d73dc046f",101]],["bob.locked.101","locked",["0x51eB393d83A197b488A286D8b0E71C2d73dc046f",101]],["bob.balanceOf.102","balanceOf",["0x51eB393d83A197b488A286D8b0E71C2d73dc046f",102]],["bob.locked.102","locked",["0x51eB393d83A197b488A286D8b0E71C2d73dc046f",102]],["D.capacity","capacity",[3]],["D.bonds","bonds",[3]],["D.reserved","reserved",[3]],["D.delivered","delivered",[3]],["D.paid","paid",[3]],["D.pendingRelease","pendingRelease",[3]]];
const expected=()=>({"runtimeHash":"0xbd1fc26b0b81a43ff2b1186ded0a85aeca2a75f32556246e20d9f97117390988","issuer":"0x9b6e09EAff847d20f299BE6824fEa336931A06DB","verifier":"0xfF91779312F2bd0A21c6878C0B5EFf33aD2dd768","schedule":"0xecc966ff1e09266118d164b6f2f5c64aae4198808f6a8672ca9952e2c45fb2bf","tradeEnd":1798891200,"cancelEnd":1798977600,"bookEnd":1799020800,"deliveryEnd":1799193600,"validUntil":1799020800,"proof":"0x071dbeffc202e42ff57aa177b3e936c1f13a3af1f0a443930ed96fb03b11a678","liveLimit":75,"paused":false,"cumulative":0,"escrow":30000,"burned":0,"nextLot":0,"nextBooking":0,"BASE":101,"REWARD":102,"requestUsed":false,"alice.eligible":true,"alice.award":[12,8,false],"alice.cash":0,"alice.balanceOf.101":0,"alice.locked.101":0,"alice.balanceOf.102":0,"alice.locked.102":0,"A.capacity":25,"A.bonds":5000,"A.reserved":0,"A.delivered":0,"A.paid":0,"A.pendingRelease":0,"chen.eligible":true,"chen.award":[12,14,false],"chen.cash":0,"chen.balanceOf.101":0,"chen.locked.101":0,"chen.balanceOf.102":0,"chen.locked.102":0,"B.capacity":25,"B.bonds":5000,"B.reserved":0,"B.delivered":0,"B.paid":0,"B.pendingRelease":0,"david.eligible":true,"david.award":[12,17,false],"david.cash":0,"david.balanceOf.101":0,"david.locked.101":0,"david.balanceOf.102":0,"david.locked.102":0,"C.capacity":25,"C.bonds":5000,"C.reserved":0,"C.delivered":0,"C.paid":0,"C.pendingRelease":0,"bob.eligible":true,"bob.award":[0,0,false],"bob.cash":10000,"bob.balanceOf.101":0,"bob.locked.101":0,"bob.balanceOf.102":0,"bob.locked.102":0,"D.capacity":25,"D.bonds":5000,"D.reserved":0,"D.delivered":0,"D.paid":0,"D.pendingRelease":0});
function compare(p,stage,state){must(stage==="attest" && same(state,expected()),"state mismatch")}
const cancelled='354b518c92998b7e124ff493709090aaf59fbe4bd48b89f5b3ae86b303c1cb41';
const cutoff=sec(b.issuanceCutoff);
const reviewOnly=Symbol('unsigned review only');
const action='AUTHORISE ONE NCT HUMAN HANDOFF FOR ALICE 12 BASE 8 REWARD AFTER PRIOR CANCELLATION';
const providers=['publicnode','drpc','tenderly'];
const keys=(o,names)=>must(o && same(Object.keys(o).sort(),names.split(' ').sort()),'unexpected fields');
const uint=s=>{must(typeof s==='string'&&/^(0|[1-9][0-9]{0,77})$/.test(s),'wei');return BigInt(s)};
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const hash=v=>isHexString(v,32)&&v!==ZeroHash;
const timestamp=()=>Math.floor(Date.now()/1000);
function scope(p){return {chainId:p.chainId,contract:p.target,request:p.request}}
const types={AliceIssue:[
  ['action','string'],['issuer','address'],['recipient','address'],['base101','uint256'],['reward102','uint256'],
  ['request','bytes32'],['callDigest','bytes32'],['proof','bytes32'],['version','uint256'],
  ['deadline','uint256'],['priorCancellation','bytes32'],['blockNumber','uint256'],['blockHash','bytes32'],
  ['observations','bytes32'],['nonce','uint256'],['valueWei','uint256'],['gasLimit','uint256'],['maxFeePerGas','uint256'],
  ['maxPriorityFeePerGas','uint256'],['maxCostWei','uint256'],['approvedAt','uint256'],['expires','uint256']
].map(([name,type])=>({name,type}))};
function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
  return value;
}
function typed(p,x){
  const {tx,decision:d}=x;
  const domain={name:'BencaoChain Alice human handoff',version:'1',chainId:p.chainId,verifyingContract:p.target};
  const message={action,issuer:p.r.nct,recipient:p.r.alice,base101:12,reward102:8,request:p.request,
    callDigest:callHash(p.calls.issue),proof:p.proof,version:1,deadline:cutoff,
    priorCancellation:'0x'+cancelled,
    blockNumber:d.blockNumber,blockHash:d.blockHash,observations:id(JSON.stringify(canonical(x.nodes))),nonce:tx.nonce,valueWei:0,gasLimit:tx.gasLimit,
    maxFeePerGas:tx.maxFeePerGas,maxPriorityFeePerGas:tx.maxPriorityFeePerGas,
    maxCostWei:d.maxCostWei,approvedAt:d.approvedAt,expires:d.expires};
  return {domain,types,message};
}
function timing(d,now){
  freshness(now);
  must(integer(d.approvedAt)&&integer(d.expires)&&d.approvedAt<=now && now<d.expires &&
    d.expires<=cutoff && d.expires-d.approvedAt<=120 && now<sec(a.expires),'approval window');
}
function validate(p,x,now,mode){
  
  const d=x?.decision;
  must(d?.kind==='NCT_EIP712' && d.action===action,'independent approval required');
  keys(x,'decision tx nodes signer');
  keys(d,'kind action approvedAt expires blockNumber blockHash maxCostWei signature');
  timing(d,now);
  must(integer(d.blockNumber)&&hash(d.blockHash),'anchor');
  must(d.approvedAt>sec('2026-12-23T22:31:47Z') && d.blockNumber>12398900,'old decision');
  const t=x.tx;
  keys(t,'chainId from to data value nonce gasLimit maxFeePerGas maxPriorityFeePerGas');
  must(x.signer===p.r.nct && t.from===p.r.nct,'signer');
  must(t.chainId===p.chainId && t.to===p.target && t.value==='0' &&
    t.data===p.calls.issue.data && iface.parseTransaction({data:t.data}).name==='issue','exact call');
  must(integer(t.nonce)&&integer(t.gasLimit)&&t.gasLimit>0,'transaction bounds');
  const price=uint(t.maxFeePerGas),tip=uint(t.maxPriorityFeePerGas),cost=price*BigInt(t.gasLimit);
  must(price>0n && tip<=price && cost<=uint(d.maxCostWei),'fee cap');
  const {domain,types,message}=typed(p,x);
  const digest=TypedDataEncoder.hash(domain,types,message);
  must(Array.isArray(x.nodes)&&x.nodes.length===3,'node count');
  const first=x.nodes[0];
  for(const [i,n] of x.nodes.entries()){
    keys(n,'provider chainId number hash timestamp observedAt state fixed latest pending nonce pendingNonce balanceWei estimate baseFeePerGas callDigest');
    must(n.provider===providers[i] && n.chainId===p.chainId && n.number===d.blockNumber &&
      n.hash===d.blockHash && n.timestamp===first.timestamp && n.callDigest===message.callDigest,'node identity');
    must(integer(n.timestamp)&&integer(n.observedAt)&&n.timestamp<=n.observedAt &&
      n.observedAt<=d.approvedAt && d.approvedAt<=now && now-n.timestamp<=120 &&
      now-n.observedAt<=30,'stale observation');
    must(n.fixed==='pass'&&n.latest==='pass'&&n.pending==='pass','simulation');
    must(t.nonce===n.nonce && n.pendingNonce===t.nonce,'nonce');
    must(n.estimate===first.estimate && integer(n.estimate)&&n.estimate>0 && n.estimate<=t.gasLimit &&
      n.balanceWei===first.balanceWei && uint(n.balanceWei)>=cost && n.baseFeePerGas===first.baseFeePerGas &&
      uint(n.baseFeePerGas)+tip<=price,'gas or balance');
    compare(p,'attest',n.state);
  }
  if(mode===reviewOnly){
    must(d.signature===null,'unsigned only');
    return structuredClone({domain,types,message,digest,executionAuthorized:false});
  }
  {
    must(isHexString(d.signature,65),'NCT signature required');
    let recovered;
    try{recovered=verifyTypedData(domain,types,message,d.signature)}catch{}
    must(recovered===p.r.nct,'NCT identity');
  }
  return digest;
}
const names=Object.freeze(['publicnode','drpc','tenderly']);
const q=s=>{must(typeof s==='string'&&/^0x(0|[1-9a-f][0-9a-f]*)$/.test(s),'quantity');return BigInt(s)};
const num=s=>{const n=Number(q(s));must(Number.isSafeInteger(n),'counter');return n};
function header(h){
  must(h && isHexString(h.hash,32)&&h.hash!==ZeroHash,'header');
  return {number:num(h.number),hash:h.hash,timestamp:num(h.timestamp),baseFeePerGas:String(q(h.baseFeePerGas))};
}
const head=[['eth_chainId'],['eth_getBlockByNumber','latest',false]];
function program(p,tag,gas,legacyKeys,fees,nonce){
  const who=p.r.nct,to=p.target,tx={from:who,to,data:p.calls.issue.data,value:'0x0'};
  const limited={...tx,gas:toQuantity(gas)};
  if(!legacyKeys)Object.assign(limited,{nonce:toQuantity(nonce),maxFeePerGas:toQuantity(BigInt(fees.maxFeePerGas)),
    maxPriorityFeePerGas:toQuantity(BigInt(fees.maxPriorityFeePerGas))});
  const list=queries(p),rows=legacyKeys?legacyKeys.map(key=>list.find(v=>v[0]===key)):list;
  const calls=[...head,['eth_getBlockByNumber',tag,false],['eth_getTransactionCount',who,tag],
    ...[to,who,p.r.alice].map(a=>['eth_getCode',a,tag]),['eth_getBalance',who,tag],
    ['eth_estimateGas',tx,tag],['eth_gasPrice'],...[tag,'latest','pending'].map(t=>['eth_call',limited,t]),
    ['eth_call',{to,data:iface.encodeFunctionData('cumulative')},'pending'],
    ...rows.map(([,fn,args])=>['eth_call',{to,data:iface.encodeFunctionData(fn,args)},tag]),
    ...['latest','pending'].map(t=>['eth_getTransactionCount',who,t]),['eth_getBlockByNumber',tag,false]];
  return {rows,calls};
}
const rpc=(items,offset=0)=>items.map(([method,...params],i)=>({id:offset+i+1,jsonrpc:'2.0',method,params}));
function unpack(log,legacy){
  const data=[];
  for(const g of log){
    const ans=Array.isArray(g.responses)?g.responses:[g.responses];
    must(ans.length===g.requests.length&&ans.length>0,'response count');
    for(const r of g.requests){
      must(r.id===data.length+1&&r.jsonrpc==='2.0','request id');
      const found=ans.filter(a=>a.id===r.id);
      must(found.length===1&&found[0].jsonrpc==='2.0','response id');
      const a=found[0];
      if(legacy && [13,14].includes(r.id) && a.error?.code===19 && !('result' in a)){
        data.push([r,null]);continue;
      }
      must(String(g.http)==='200' && !('error' in a) && a.result!=null,'RPC unavailable');
      data.push([r,a.result]);
    }
  }
  return data;
}
function decode(p,provider,log,gas,at,legacyKeys,fees){
  const legacy=!!legacyKeys;
  const pairs=unpack(log,legacy&&provider==='drpc');
  const res=pairs.map(x=>x[1]),h=header(res[2]),top=header(res[1]),tag=toQuantity(h.number);
  const {calls,rows}=program(p,tag,gas,legacyKeys,fees,num(res[3]));
  must(same(pairs.map(x=>x[0]),rpc(calls)),'request mismatch');
  must(num(res[0])===p.chainId,'chain');
  must(top.number>=h.number && (top.number!==h.number || same(top,h)) && same(header(res.at(-1)),h),'reorg');
  if(!legacy)must(same(top,h),'head drift');
  must(keccak256(res[4])===p.runtimeHash && res[5]==='0x' && res[6]==='0x','code');
  must(res[3]===res.at(-3)&&res[3]===res.at(-2),'nonce');
  must(q(res[9])>0n && q(res[9])>=BigInt(h.baseFeePerGas),'quote');
  must(res[10]==='0x'&&res[11]==='0x','simulation');
  const uncertain=legacy && res[12]===null && res[13]===null;
  must(uncertain || res[12]==='0x' && res[13]===iface.encodeFunctionResult('cumulative',[0]),'pending');
  const state={runtimeHash:keccak256(res[4])},want=expected(p,'attest');
  for(const [i,[k,f]] of rows.entries()){
    const raw=res[i+14];let vs;
    try{vs=Array.from(iface.decodeFunctionResult(f,raw))}catch{throw Error('noncanonical '+k)}
    must(iface.encodeFunctionResult(f,vs)===raw,'noncanonical '+k);
    const values=vs.map(v=>typeof v==='bigint'?Number(v):v);
    state[k]=values.length===1?values[0]:values;
    must(same(state[k],want[k]),'state '+k);
  }
  if(!legacy)compare(p,'attest',state);
  return {provider,chainId:p.chainId,...h,observedAt:at,state,fixed:'pass',latest:'pass',
    pending:uncertain?'unconfirmed code 19':'pass',nonce:num(res[3]),pendingNonce:num(res.at(-2)),
    balanceWei:String(q(res[7])),estimate:num(res[8]),callDigest:p.calls.issue.digest};
}
function agree(nodes){
  const stable=({provider,observedAt,pending,...v})=>v;
  must(nodes.every(n=>same(stable(n),stable(nodes[0]))),'provider conflict');
  return nodes;
}
async function collect(p,fees,exchange,clock){
  const gas=fees.gasLimit;
  const start=clock();
  const evidence=await Promise.all(names.map(async(provider,i)=>{
    const log=[];
    async function batch(requests){
      const answer=await exchange(provider,structuredClone(requests));
      log.push({requests,http:answer.http,responses:structuredClone(answer.responses)});
    }
    const width=[10,3,1][i];
    await batch(rpc(head));
    const first=unpack(log,false);
    must(num(first[0][1])===p.chainId,'chain');
    const tag=toQuantity(header(first[1][1]).number);
    await batch(rpc([['eth_getBlockByNumber',tag,false],['eth_getTransactionCount',p.r.nct,tag]],2));
    const nonce=num(unpack(log,false)[3][1]);
    const requests=rpc(program(p,tag,gas,null,fees,nonce).calls);
    for(let j=4;j<requests.length;j+=width)await batch(requests.slice(j,j+width));
    const at=clock(),node=decode(p,provider,log,gas,start,null,fees);
    must(at>=start && at-start<=30 && node.timestamp<=start && at-node.timestamp<=120,'collection time');
    return {log,node};
  }));
  return {nodes:agree(evidence.map(e=>e.node)),raw:evidence.map(e=>e.log)};
}
// Render from the same canonical transaction passed to the NCT human.
const e=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const utc=n=>new Date(n*1000).toISOString().replace('.000Z',' UTC').replace('T',' ');
const txFields='chainId from to data value nonce gasLimit maxFeePerGas maxPriorityFeePerGas';
function show(p,t,ctx){
  const hold=ctx===null;
  keys(t,txFields);
  const fixed=p.calls.issue;
  for(const k of ['chainId','from','to','value','data'])must(t[k]===fixed[k],'transaction drift');
  const args=iface.decodeFunctionData('issue',t.data);
  must(args[0]===p.r.alice&&args[1]===12n&&args[2]===8n&&args[3]===p.request&&args[4]===p.schedule&&
    args[5]===p.proof&&args[6]===1n&&args[7]===BigInt(cutoff)&&iface.encodeFunctionData('issue',args)===t.data,'decoded issue');
  const pending='待重新核验';
  const row=(k,label,v)=>'<dt>'+e(label)+'</dt><dd data-key="'+e(k)+'">'+e(v)+'</dd>';
  const field=(k,label)=>row(k,label,t[k]??pending);
  const status=hold?'暂停执行 · 未获批准':p.chainId===11155111?'等待独立人工批准':'隔离演练 · 合成数据';
  const cap=hold?'未批准':ctx.cap;
  const cost=hold?'未核定':String(BigInt(t.gasLimit)*BigInt(t.maxFeePerGas));
  const notice=hold?'原请求已取消。历史记录每端缺少 43 项合约读数，dRPC 待处理模拟返回错误 19。原报价失效，未生成新批准。':
    '核对全部字段及费用上限。取消、超时或任何差异都会阻止交接。只有 NCT 人工有权作出最终决定。';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Alice · 最终核对</title><style>
*{box-sizing:border-box}body{background:#eff4f2;color:#183934;margin:0;font:15px/1.5 system-ui,sans-serif}main{max-width:900px;margin:auto;padding:24px 14px}header,section{padding:20px 26px;margin-bottom:14px;border-radius:14px;background:#fff}header{background:#123e38;color:white}h1{font-size:clamp(24px,5vw,34px);margin:7px 0}h2{font-size:17px;margin:0 0 12px}aside{background:#fff3de;color:#753507;padding:16px 23px;margin-bottom:14px;border-left:5px solid #b5652d}dl{display:grid;grid-template-columns:185px minmax(0,1fr);gap:9px;margin:0}dt{color:#526d67}dd{margin:0;overflow-wrap:anywhere;font:14px/1.55 ui-monospace,monospace}strong{display:block;margin-bottom:4px}small{letter-spacing:1px}@media(max-width:550px){dl{grid-template-columns:1fr;gap:3px}dt{margin-top:6px}header,section{padding:16px}}@media print{section{break-inside:avoid}body{background:white}}
</style></head><body><main><header><small>BENCAOCHAIN　/　G1-03　/　${p.chainId===11155111?'SEPOLIA':'LOCAL'}</small>
<h1>Alice · ${args[1]} Base ＋ ${args[2]} Reward</h1>合计 ${args[1]+args[2]} 小时　·　仅限 NCT 人工核对</header>
<aside><strong>${status}</strong>${notice}</aside>
<section><h2>01　身份与调用</h2><dl>${field('chainId','链 ID')}${field('from','NCT 发行人')}${field('to','Lifecycle 合约')}${row('alice','Alice 接收人',args[0])}${row('method','方法',iface.getFunction('issue').format())}${row('base','Base · ID 101',args[1])}${row('reward','Reward · ID 102',args[2])}${field('value','附带金额 · wei')}${field('nonce','NCT nonce')}</dl></section>
<section><h2>02　费用边界</h2><dl>${field('gasLimit','Gas 上限')}${field('maxFeePerGas','最高费率 · wei/Gas')}${field('maxPriorityFeePerGas','优先费上限 · wei/Gas')}${row('cost','最坏网络费 · wei',cost)}${row('cap','人工总上限 · wei',cap)}</dl></section>
<section><h2>03　证明与时限</h2><dl>${row('request','请求 ID',args[3])}${row('schedule','分配摘要',args[4])}${row('proof','证明摘要',args[5])}${row('version','证明版本',args[6])}${row('proofExpiry','证明到期',utc(sec(a.expires)))}${row('deadline','发行截止（不含）',utc(Number(args[7])))}${row('block','区块号',ctx?.block??pending)}${row('anchor','区块哈希',ctx?.anchor??pending)}${row('expires','交接截止（不含）',hold?'未生效':utc(ctx.expires))}</dl></section>
<section><h2>04　交接原文</h2><dl>${row('callDigest','调用摘要',fixed.digest)}${row('approval','独立审批摘要',ctx?.digest??'未生成')}${field('data','完整 calldata')}</dl></section>
<p>本页不连接钱包，不签署或发送交易。参数认可不构成执行批准。</p></main></body></html>`;
}
function finalCheck(p,exact,original,ctx,html,displayHash){
  must(Object.isFrozen(exact)&&same(exact,original),'handoff drift');
  must(show(p,exact,ctx)===html && id(html)===displayHash,'display drift');
}
const stable=nodes=>nodes.map(({observedAt,...rest})=>rest);
async function session(fees){
  const f=structuredClone(fees);
  keys(f,'gasLimit maxFeePerGas maxPriorityFeePerGas maxCostWei');
  const {gasLimit,maxFeePerGas,maxPriorityFeePerGas,maxCostWei}=f;
  must(integer(gasLimit)&&gasLimit>0 && uint(maxFeePerGas)>0n && uint(maxPriorityFeePerGas)<=uint(maxFeePerGas)
    && BigInt(gasLimit)*uint(maxFeePerGas)<=uint(maxCostWei),'fee cap');
  const start=clock();freshness(start);
  const first=await collect(p,f,exchange,clock),n=first.nodes[0],now=clock();
  must(now>=start,'clock rollback');
  const {chainId,from,to,data,value}=p.calls.issue;
  const tx=Object.freeze({chainId,from,to,data,value,nonce:n.nonce,gasLimit,maxFeePerGas,maxPriorityFeePerGas});
  const decision={kind:'NCT_EIP712',action,approvedAt:now,expires:Math.min(now+120,cutoff,n.observedAt+31,n.timestamp+121),
    blockNumber:n.number,blockHash:n.hash,maxCostWei,signature:null};
  const packet={tx,signer:from,decision,nodes:first.nodes};
  const description=validate(p,packet,now,reviewOnly),{digest}=description;
  const ctx=Object.freeze({block:n.number,anchor:n.hash,expires:decision.expires,digest,cap:maxCostWei});
  const html=show(p,tx,ctx),displayHash=id(html);
  const identity=id(JSON.stringify([digest,displayHash,id(JSON.stringify(first.raw)),p.request]));
  let started=false,cancelled=false;
  function checkTime(min){
    must(!cancelled,'cancelled');
    const at=clock();must(at>=min&&at<decision.expires,'review expired');return at;
  }
  async function finish(answer,human){
    must(!started,'closed');started=true;
    const r=structuredClone(answer);
    keys(r,'choice identity digest displayHash signature');
    must(typeof human==='function' && r.choice==='REVIEWED' && r.identity===identity &&
      r.digest===digest && r.displayHash===displayHash,'review mismatch');
    const signed={...packet,decision:{...decision,signature:r.signature}};
    const at=checkTime(now);
    must(validate(p,signed,at)===digest,'approval drift');
    const last=await collect(p,f,exchange,clock);
    must(same(stable(last.nodes),stable(first.nodes)),'state changed');
    const checked=checkTime(at);
    must(validate(p,signed,checked)===digest,'approval drift');
    finalCheck(p,tx,tx,ctx,html,displayHash);
    commit(scope(p),{state:'RESERVED',approvalDigest:digest,at:checked,callDigest:p.calls.issue.digest,displayHash,identity});
    const finalAt=checkTime(checked);
    must(validate(p,signed,finalAt)===digest,'approval drift');
    const exact=Object.freeze({...signed.tx});
    finalCheck(p,exact,tx,ctx,html,displayHash);
    checkTime(finalAt);
    return human(exact);
  }
  return Object.freeze({html,displayHash,identity,digest,description:structuredClone(description),
    cancel(){cancelled=true},finish});
}

function route(args){
  must(args.length<=1,'unexpected arguments');
  if(args.length===1)return session(args[0]);
  const {chainId,from,to,value,data}=p.calls.issue;
  const html=show(p,{chainId,from,to,value,data,nonce:null,gasLimit:null,maxFeePerGas:null,maxPriorityFeePerGas:null},null);
  return Object.freeze({status:'HELD_AFTER_CANCELLATION',executionAuthorized:false,html,displayHash:id(html)});
}
const home=fileURLToPath(new URL('../../phase6-alice-control/store',import.meta.url));
const clock=()=>Math.floor(Date.now()/1000);
function exchange(){throw Error('offline hold')}
const holdHash='db5a998b1b6bb62cae20222785e96a90e1cd18335577445155e1e72500824b25';
function requireSafe(ok){if(!ok)throw Error('unsafe store')}
function slot({chainId,contract,request}){

  requireSafe(chainId===11155111);
  const dir=home;
  requireSafe(fs.realpathSync(dir)===dir);
  const {dev,ino}=fs.statSync(dir,{bigint:true});
  requireSafe(id(String(dev)+'/'+String(ino))==="0x8bf2affcc3567da9b58001f43531490bc578e340c814bab0e5222368114929aa");
  const s=fs.lstatSync(dir);
  requireSafe(s.isDirectory() && s.uid===process.getuid() && (s.mode&0o077)===0);
  const marker=path.join(dir,'hold.json');
  requireSafe(fs.lstatSync(marker).isFile());
  const raw=fs.readFileSync(marker),meta=JSON.parse(raw);
  requireSafe(createHash('sha256').update(raw).digest('hex')===holdHash);
  requireSafe(meta.chainId===chainId && meta.contract===contract && meta.request===request &&
    meta.executionAuthorized===false && meta.state==='HELD_AFTER_CANCELLATION');
  // Exactly one request in this store. Neither fee, session nor approval ID is a key.
  return {dir,file:path.join(dir,'terminal.json')};
}
function commit(scope,event){
  const {dir,file}=slot(scope);
  requireSafe(['REVOKED','RESERVED'].includes(event.state));
  let fd;
  try{fd=fs.openSync(file,'wx',0o600)}
  catch(e){
    if(e.code!=='EEXIST')throw e;
    let revoked=false;
    try{revoked=fs.lstatSync(file).isFile() && JSON.parse(fs.readFileSync(file)).state==='REVOKED'}catch{}
    throw Error(revoked?'revoked':'already attempted or uncertain');
  }
  try{
    fs.writeFileSync(fd,JSON.stringify({...scope,...event})+'\n');
    fs.fsyncSync(fd);
  }finally{fs.closeSync(fd)}
  const parent=fs.openSync(dir,'r');
  try{fs.fsyncSync(parent)}finally{fs.closeSync(parent)}
  // Never unlink or retry after errors, cancellation or an uncertain outcome.
}

export function reviewAlice(){

  const {file}=slot(scope(p));
  try{fs.lstatSync(file);throw Error('terminal')}catch(e){if(e.code!=='ENOENT')throw e}
  return route(arguments);
}
