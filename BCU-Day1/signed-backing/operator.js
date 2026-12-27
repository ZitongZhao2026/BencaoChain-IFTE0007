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
function unsigned(t){
 const {p,tx}=t;
 check(p.from===info.owner&&tx.from===p.from&&p.step===info.step&&p.chainId===11155111&&p.type===2&&p.value===0&&
  !p.accessList.length&&tx.value==='0x0'&&p.data===tx.data&&p.to===(tx.to??null)&&Number(tx.gas)===p.gasLimit&&
  BigInt(tx.maxFeePerGas)===BigInt(p.maxFeePerGas)&&BigInt(tx.maxPriorityFeePerGas)===BigInt(p.maxPriorityFeePerGas)&&
  BigInt(p.maximumWei)===BigInt(p.gasLimit)*BigInt(p.maxFeePerGas)&&ethers.keccak256(tx.data)===t.calldataHash);
 const digest=ethers.Transaction.from({type:2,nonce:p.nonce,chainId:11155111,value:0,to:p.to,data:p.data,accessList:[],
  gasLimit:p.gasLimit,maxFeePerGas:p.maxFeePerGas,maxPriorityFeePerGas:p.maxPriorityFeePerGas}).unsignedHash;
 check(digest===p.unsignedHash);return digest;
}
async function crossCheck(t){
 const tag=ethers.toQuantity(t.tag.number),a=info.owner,partial={...t.tx};delete partial.gas;
 const adapter=await read('eth_getCode',t.adapter,'pending');
 check(t.view?ethers.keccak256(adapter)===t.adapterHash:adapter==='0x');
 const [block,latest,pending,balance,code,sim,gas,view,liveBalance,liveCode]=await Promise.all([
  read('eth_getBlockByNumber',tag,false),read('eth_getTransactionCount',a,'latest'),read('eth_getTransactionCount',a,'pending'),
  read('eth_getBalance',a,tag),read('eth_getCode',a,'pending'),read('eth_call',t.tx,tag),read('eth_estimateGas',partial,tag),
  t.view?read('eth_call',t.view.input,tag):null,read('eth_getBalance',a,'pending'),read('eth_getCode',t.gate,'pending')]);
 check(block.hash===t.tag.hash&&code==='0x'&&balance===liveBalance&&Number(gas)>0&&Number(gas)<=t.p.gasLimit);
 if(t.view)check(ethers.keccak256(view)===t.view.hash&&sim==='0x'&&ethers.keccak256(liveCode)===t.gateCodeHash);
 else check(ethers.keccak256(sim)===t.gateCodeHash&&liveCode==='0x'&&await read('eth_getCode',t.token,'pending')==='0x');
 return {...await identity(),block:block.hash,latest:Number(latest),pending:Number(pending),balance,boundReview:t.boundReview};
}
async function decide(t,digest){
 await identity();say('正在完成两轮三节点复核。核验通过后仅请求一次钱包预览，请本人逐项核对。');
 const refreshed=await post('decision',{action:'PERSONALLY_APPROVE_EXACT_CALL',digest,intent:t.p.intent});
 check(unsigned(refreshed)===digest&&t.p.intent===refreshed.p.intent);
 const result=await crossCheck(refreshed);
 const fresh=()=>check(!changed&&wallets.size===1&&document.hasFocus()&&!document.hidden&&Date.now()>=refreshed.checkedAt&&Date.now()-refreshed.checkedAt<=30000);
 fresh();const release=await post('release',result);check(release.digest===digest);await identity();fresh();
 const tx={...t.tx,chainId:'0xaa36a7',type:'0x2',nonce:ethers.toQuantity(t.p.nonce),accessList:[]};
 handed=true;say('仅接受 NCT 直接发出的 Type 2 交易。若出现智能账户升级、委托、批量、代付、费用或目标变化，或无法核实，请拒绝。不要重发。');
 let status='UNKNOWN',hash=null;
 try{
  const h=await w.request({method:'eth_sendTransaction',params:[tx]});
  if(ethers.isHexString(h,32)){hash=h;status='HASH'}
 }catch(e){if(e.code===4001)status='REJECTED'}
 say(hash?'已收到交易哈希，仍待核实回执与状态。\n'+hash:status==='REJECTED'?'钱包已拒绝。不会重发。':'结果未知。不要重发。');
 await post('result',{hash,status});
}
async function open(){
 check(wallets.size===1);w=[...wallets][0];
 if(info.identity&&!(await read('eth_accounts')).length)await w.request({method:'eth_requestAccounts',params:[]});
 const id=await identity();
 for(const event of ['accountsChanged','chainChanged','disconnect'])w.on(event,()=>{changed=true;stop()});
 await post('account',id);
 if(info.identity){say('Sepolia 与唯一公开账户匹配。此页面无交易权限。');return}
 say('正在生成未签名方案。');const t=await post('draft'),p=t.p,digest=unsigned(t);
 el('article').hidden=false;el('#raw').textContent=JSON.stringify(p,null,2);
 el('#details').textContent=[
  '操作　'+t.method+'　　交易序号　'+p.nonce+'　　转账金额　0 ETH',
  '本次目标　'+(p.to||'创建三个独立合约并登记担保，不发行代币'),'审批合约　'+t.gate,'代币合约　'+t.token,'核验合约　'+t.adapter,
  '该批次唯一允许的发行　Alice 12 Base + 8 Reward','接收人　'+t.recipient,
  '模拟担保　4 × 25 小时，4 × £50 保证金，£300 托管，上限 75',
  'Gas 上限　'+p.gasLimit+'　单价上限　'+ethers.formatUnits(p.maxFeePerGas,9)+' gwei　优先费上限　1 gwei',
  '最高测试网费用　'+ethers.formatEther(p.maximumWei)+' Sepolia ETH',
  '未签名交易摘要　'+digest,'调用数据摘要　'+t.calldataHash,'担保证据　'+t.proof,'发行意图　'+p.intent,'唯一请求　'+p.request,
  '批次发行截止　2027-01-05 12:00 UTC',p.until?'本次最迟入块时间（不含）　'+new Date(p.until*1000).toISOString():''
 ].join('\n');
 say('仅批准本页展示的单笔直接 Type 2 交易。钱包若增加委托或批量操作、修改费用或无法核对，请拒绝。');
 next('本人同意这笔 '+t.method+'，核验后打开 MetaMask',()=>decide(t,digest));
}
post('info').then(x=>{
 info=x;el('#title').textContent=x.identity?'只读核对 MetaMask 账户':'本人审阅单笔测试网操作';
 el('#account').textContent=x.batch+'\n'+x.owner+'\n\n'+x.summary;
 next(x.identity?'连接并核对指定账户':'读取已连接账户及未签名方案',open);
}).catch(stop);
