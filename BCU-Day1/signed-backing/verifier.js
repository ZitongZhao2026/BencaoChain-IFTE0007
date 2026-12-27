'use strict';
// A dormant user interface. No wallet calls on load. No key handling, automatic retries or automatic account changes.
const el=s=>document.querySelector(s),button=el('button'),say=t=>el('#message').textContent=t;
const wallets=new Set(),token=el('meta[name=session]').content;
let changed=false,w,info,handed=false;
const check=x=>{if(!x)throw Error('stop')};
const post=async(path,x={})=>{
 const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Review':token},body:JSON.stringify(x)});
 check(r.ok);return r.json();
};
function stop(){button.disabled=true;say(handed?'已进入钱包交接。若内容不符请拒绝。状态未核实前不要重发。':'核对未通过，已停止。没有自动重试。')}
function next(label,act){
 button.textContent=label;button.disabled=false;
 button.onclick=async event=>{
  if(!event.isTrusted||button.disabled||changed||handed||!document.hasFocus()||document.hidden)return;
  button.disabled=true;button.textContent='已收到点击';
  try{await act()}catch{stop()}
 };
}
window.addEventListener('eip6963:announceProvider',event=>{
 const {provider,info:i}=event.detail||{};
 if(i?.rdns!=='io.metamask'||!provider?.isMetaMask||wallets.has(provider))return;
 wallets.add(provider);if(wallets.size>1){changed=true;stop()}
});
window.dispatchEvent(new Event('eip6963:requestProvider'));
const read=(method,...params)=>{
 check(!changed&&wallets.size===1&&['eth_chainId','eth_accounts','eth_getTransactionCount','eth_getBalance','eth_getBlockByNumber','eth_getCode','eth_call','eth_estimateGas'].includes(method));
 return w.request({method,params});
};
async function identity(){
 check(await read('eth_chainId')==='0xaa36a7');
 const a=await read('eth_accounts');
 check(a.length===1&&ethers.getAddress(a[0])===info.owner&&!changed);
 return {account:info.owner,chainId:11155111};
}
async function checkID(){
 const id=await identity(),v=info.owner;
 const [marker,seq,latest]=await Promise.all([read('eth_getCode',v,'pending'),read('eth_getTransactionCount',v,'pending'),read('eth_getTransactionCount',v,'latest')]);
 check(marker===info.marker&&seq===latest&&Number(seq)===info.verifierNonce);
 return {...id,marker,seq:Number(seq)};
}
function checkMessage(){
 const {payload:p,digest,until}=info.statement;
 const {domain,types,message:m}=p;
 check(p.primaryType==='RegisterBacking'&&domain.name==='BCU synthetic evidence only'&&domain.version==='1'&&Number(domain.chainId)===11155111);
 check(ethers.getAddress(m.operator)===info.nct&&ethers.getAddress(m.gate)===info.targets[0]&&ethers.getAddress(domain.verifyingContract)===info.targets[1]&&ethers.getAddress(m.token)===info.targets[2]);
 check(ethers.getCreateAddress({from:info.nct,nonce:info.nonce})===info.targets[0]&&ethers.getCreateAddress({from:info.targets[0],nonce:1})===info.targets[1]&&ethers.getCreateAddress({from:info.targets[0],nonce:2})===info.targets[2]);
 check(m.batch===ethers.id(info.batch)&&Number(m.version)===1&&Number(m.hoursPerCentre)===25&&Number(m.bondPencePerCentre)===5000&&Number(m.escrowPence)===30000&&Number(m.cap)===75&&Number(m.expiry)===1799539200&&Number(m.submitBefore)===until&&until<=1799150400);
 check(ethers.TypedDataEncoder.hash(domain,{RegisterBacking:types.RegisterBacking},m)===digest&&Date.now()/1000<until-1800);
 return digest;
}
async function signBacking(){
 const digest=checkMessage();say('正在核对三节点与本地账户。仅请求一份担保消息，不发交易。');
 const checkResult=await post('check',{...await checkID(),digest,action:'PERSONALLY_AUTHORIZE_BACKING_ONLY'});
 const [b,n,p,c]=await Promise.all([read('eth_getBlockByNumber',ethers.toQuantity(checkResult.head.number),false),read('eth_getTransactionCount',info.nct,'latest'),read('eth_getTransactionCount',info.nct,'pending'),read('eth_getCode',info.nct,'pending')]);
 check(c==='0x'&&n===p&&Number(n)===info.nonce&&b.hash===checkResult.head.hash&&digest===checkResult.digest);
 const fresh=()=>check(!changed&&!document.hidden&&document.hasFocus()&&checkMessage()===digest&&Date.now()>=checkResult.checkedAt&&Date.now()-checkResult.checkedAt<=30000);
 const id=await checkID();fresh();
 const lock=await post('lock',{...id,block:b.hash,nctNonce:Number(n),digest});check(lock.digest===digest);await identity();fresh();
 handed=true;say('只核对 RegisterBacking 消息。若钱包显示交易、费用、授权额度或委托，请拒绝。');
 let status='UNKNOWN',signature;
 try{
  const s=await w.request({method:'eth_signTypedData_v4',params:[info.owner,JSON.stringify(info.statement.payload)]});
  if(!changed&&ethers.isHexString(s,65)&&ethers.recoverAddress(digest,s)===info.owner){
   signature=ethers.Signature.from(s).serialized;status='SIGNED';
  }
 }catch(e){if(e.code===4001)status='REJECTED'}
 const saved=await post('result',{...id,digest,status,signature});
 say(saved.status==='SIGNED'?'担保签名已验真。没有部署或发行。':saved.status==='REJECTED'?'签名已拒绝，未重发。':'结果未核实，禁止重试。');
}
async function open(){
 check(wallets.size===1);w=[...wallets][0];
 if(info.identity&&!(await read('eth_accounts')).length)await w.request({method:'eth_requestAccounts',params:[]});
 const id=await checkID();
 for(const event of ['accountsChanged','chainChanged','disconnect'])w.on(event,()=>{changed=true;stop()});
 await post('account',id);
 if(info.identity){say('Sepolia、Verifier、账户序号与委托标记相符。此页面到此停止。');return}
 checkMessage();
 const {digest,payload,until}=info.statement;
 el('article').hidden=false;el('#raw').textContent=JSON.stringify(payload,null,2);
 el('#details').textContent=['仅签署模拟担保证明。没有交易、转账、代币许可或账户委托。','模拟担保　4 × 25 小时，4 × £50 保证金，£300 托管，上限 75。','运营人　'+info.nct,'审批合约　'+info.targets[0],'核验合约　'+info.targets[1],'代币合约　'+info.targets[2],'担保证明　'+payload.message.proof,'计划　'+payload.message.schedule,'消息摘要　'+digest,'登记截止　'+new Date(until*1000).toISOString()].join('\n');
 say('仅由 Verifier 本人核对并签署。下一次点击只打开担保签名申请。');
 next('本人同意核验并打开这份担保消息',signBacking);
}
post('info').then(x=>{info=x;el('#title').textContent=x.identity?'只读核对 Verifier':'核对独立担保证明';
 el('#account').textContent=x.batch+'\n'+x.owner;next(x.identity?'只读核对 Verifier':'查看精确担保消息',open);
}).catch(stop);
