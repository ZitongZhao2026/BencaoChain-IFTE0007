'use strict';
const el=k=>document.getElementById(k),button=el('start'),wallets=new Set();
const expected='0x9b6e09eaff847d20f299be6824fea336931a06db';
const hash='0x3d4030ce4d293c6946a59e8b72ec12f5ba5c85587cd6a24bcf6f66506c1b6261';
const oldFlag='G1-COURSE-DEMO:11155111:'+expected+':9:CREATE';
const prior='22d6c85ebd98ffacb8842ae23f8af1ae27d9605fb55452e6499f2eadc918e679';
const flag=oldFlag+':review-after:'+prior;
let terms;
const noDuplicate=()=>localStorage.getItem(oldFlag)==='PRESENTING'&&!localStorage.getItem(flag);
const signingDigest=tx=>ethers.Transaction.from({chainId:11155111,type:2,nonce:9,to:null,accessList:[],value:0n,gasLimit:BigInt(tx.gas),
 maxFeePerGas:BigInt(tx.maxFeePerGas),maxPriorityFeePerGas:BigInt(tx.maxPriorityFeePerGas),data:tx.data}).unsignedHash;
const say=(status,note='')=>{el('status').textContent=status;el('note').textContent=note};
const must=(yes,why)=>{if(!yes)throw Error(why)};
function show(k,values){
 for(const [label,value] of Object.entries(values))for(const [tag,content] of [['dt',label],['dd',value]]){
  const x=document.createElement(tag);x.textContent=content;el(k).append(x);
 }
}
let key,p,w,changed=false,started=false,timer,done=false;
let walletEvent='none',blurSeen=false,hiddenSeen=false,stage='screen',walletOpened=false;
const statusFlags=()=>({stage,visible:document.visibilityState==='visible',focused:document.hasFocus(),
 topLevel:window.top===window.self,changed,blurSeen,hiddenSeen,walletEvent});
function attention(){
 if(done||walletOpened){el('attention').textContent='';return}
 const f=statusFlags();
 if(started){if(!f.visible)hiddenSeen=true;if(!f.focused)blurSeen=true}
 el('attention').textContent=changed?'钱包状态变化，停止核验。':!f.visible||!f.focused?
 '此页未取得焦点，请点此页空白处。':started?'请留在此页，等到钱包预览或停止提示出现。':'';
}
window.addEventListener('focus',attention);window.addEventListener('blur',attention);
document.addEventListener('visibilitychange',attention);
window.addEventListener('eip6963:announceProvider',e=>{
 const {info,provider}=e.detail||{};
 if(info?.rdns!=='io.metamask'||!provider?.isMetaMask||typeof provider.request!=='function'||wallets.has(provider))return;
 wallets.add(provider);
 const stop=reason=>{walletEvent=reason;changed=true;button.disabled=true;if(!done)say('钱包状态有变化，已停止','如有交易弹窗，请拒绝。不要重复发起。')};
 if(wallets.size>1)stop('provider');
 for(const k of ['accountsChanged','chainChanged','disconnect'])provider.on(k,()=>stop(k));
});
window.dispatchEvent(new Event('eip6963:requestProvider'));
const read=async(method,...params)=>{
 must(['eth_chainId','eth_accounts','eth_getBlockByNumber','eth_getTransactionCount','eth_getBalance','eth_getCode','eth_call','eth_estimateGas'].includes(method),'只读方法不匹配');
 return w.request({method,params});
};
async function identity(){
 must(wallets.size===1&&!changed,'未能唯一识别 MetaMask');
 must(await read('eth_chainId')==='0xaa36a7','网络不符');
 const a=await read('eth_accounts');
 must(a.length===1&&a[0].toLowerCase()===expected,'需仅连接 NCT');
 must(!changed&&await read('eth_chainId')==='0xaa36a7','网络已变化');
}
async function post(path,x){
 const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-BCU-Review':key},body:JSON.stringify(x),cache:'no-store',redirect:'error'});
 must(r.ok,'未通过本机复核，请保留记录');return r.json();
}
async function init(){
 try{
  const r=await fetch('terms',{cache:'no-store',redirect:'error'});must(r.ok,'本机服务未就绪');
  const data=await r.json();key=data.key;p=data.p;
  must(p.batch==='G1-COURSE-DEMO'&&p.creationHash===hash&&p.operator.toLowerCase()===expected&&p.chainId===11155111&&
   p.nonce===9&&p.operation==='CREATE'&&p.valueWei==='0'&&p.recipient===null&&p.proposedGasLimit===44839128&&
   p.proposedMaxFeePerGasWei==='2000000000'&&p.proposedPriorityFeeCapWei==='1000000000'&&p.maximumTestETH==='0.089678256','预案不匹配');
  must(ethers.getCreateAddress({from:p.operator,nonce:9})===p.predictedGate&&ethers.getCreateAddress({from:p.predictedGate,nonce:1})===p.predictedChild,'地址不匹配');
  const raw=data.creationCall;
  must(raw.from===p.operator&&raw.nonce==='0x9'&&raw.value==='0x0'&&raw.to==null&&ethers.keccak256(raw.data)===hash&&
       BigInt(raw.gas)===44839128n&&BigInt(raw.maxFeePerGas)===2000000000n&&BigInt(raw.maxPriorityFeePerGas)===1000000000n,'预审交易内容不符');
  terms=Object.freeze({action:'APPROVE_ONE_EXACT_CREATE_CONDITIONAL_ON_FRESH_CHECKS_AND_PERSONAL_WALLET_CONFIRMATION',
    previousSeal:prior,priorStoppedSeal:'9e77d37f0c8eb7179f072cc7c1aa5e5d5a99ac668a5be0558aa1adfc311b1b6a',unsignedHash:signingDigest(raw),chain:11155111,account:expected,creationHash:hash,nonce:9,
    gate:p.predictedGate,child:p.predictedChild,valueWei:'0',gas:p.proposedGasLimit,maxFee:p.proposedMaxFeePerGasWei,
    priority:p.proposedPriorityFeeCapWei,maximumTestETH:p.maximumTestETH});
  must(JSON.stringify(terms)===JSON.stringify(data.humanTerms),'预审与本机锁定的交易不一致');
  show('terms',{'网络与账户':'Sepolia · 11155111 · NCT','发送人':p.operator,'交易':'创建合约 · 无收款人 · 转入 0 ETH · 序号 9','Gas 上限':'44,839,128 · 最高 2 gwei/Gas · 优先费 1 gwei/Gas','网络费上限':'0.089678256 SepoliaETH（仅测试币）'});
  show('terms',{'预计审批合约':p.predictedGate,'预计代币合约':p.predictedChild});
  show('more',{'本次未签交易摘要':terms.unsignedHash,'创建代码摘要':hash,'审批合约代码摘要':p.predictedGateRuntimeHash,'代币合约代码摘要':p.predictedChildRuntimeHash});
  must(data.phase==='ready'&&noDuplicate(),'已有核验记录，请勿重复操作');
  w=[...wallets][0];await identity();
  await checkUnused();await identity();
  must(!changed,'钱包状态已变化');say('可不限时审阅 · Sepolia 与 NCT 已核对','最新和待处理序号均为 9，预计地址未被占用。尚未开始限时核验。');button.disabled=false;
 }catch(e){say('已停止',e.message)}
}
async function checkUnused(){
 for(const tag of ['latest','pending']){
  const values=await Promise.all([read('eth_getTransactionCount',expected,tag),
   ...[p.predictedGate,p.predictedChild].flatMap(a=>[read('eth_getCode',a,tag),read('eth_getTransactionCount',a,tag)])]);
  must(walletQuantity(values[0])===9n,'账户序号已改变，停止');
  must(values[1]==='0x'&&values[3]==='0x'&&walletQuantity(values[2])===0n&&walletQuantity(values[4])===0n,'预计合约地址已被使用');
 }
}
setTimeout(init,500);
function focused(){
 const f=statusFlags();must(f.topLevel,'当前页面嵌套在其他页面中');must(!f.changed,'钱包发出状态变化通知 '+f.walletEvent);
 must(f.visible,'核验页已被隐藏');must(f.focused,'部署窗口未取得焦点。未向钱包发起交易。');
}
async function readyWindow(){
 const start=performance.now();let since=start;
 while(performance.now()-start<45000){
  must(!changed&&window.top===window.self,'钱包或页面环境变化');
  const now=performance.now();attention();
  if(document.visibilityState!=='visible'||!document.hasFocus())since=now;
  const left=Math.ceil((6000-(now-since))/1000);
  if(left<=0){focused();return}
  say('准备核验 · 正在确认窗口焦点','窗口连续选中 6 秒才开始读取。请留在此页，无需回复聊天。');
  el('clock').textContent='启动前 '+left+' 秒 · 尚未发起联网核验';
  await new Promise(resolve=>setTimeout(resolve,150));
 }
 throw Error('未取得稳定焦点，尚未启动核验');
}
const outcome=async(status,hash=null)=>{try{await post('outcome',{status,hash})}catch{el('note').textContent+=' 本机回写未确认，请保留屏幕记录。'}};
button.addEventListener('click',async e=>{
 if(!e.isTrusted||button.disabled||started||window.top!==window.self||!navigator.userActivation.isActive)return;
 started=true;button.disabled=true;let opened=false,presented=false,screenLock,received=false;
 let begin,tick;
 try{
  focused();await identity();focused();
  must(noDuplicate(),'已有本机记录');
  try{screenLock=await navigator.wakeLock?.request('screen')}catch{}
  await readyWindow();await identity();focused();must(noDuplicate(),'已有历史交接，请停止');
  begin=Date.now();tick=performance.now();
  say('正在核对三节点与部署模拟','请保持电脑开盖、此页在前台。两轮核验间隔至少 61 秒。'+(screenLock?'已临时保持屏幕唤醒。':''));
  const release=()=>{if(screenLock&&!screenLock.released)screenLock.release().catch(()=>{})};
  setTimeout(release,135000);
  timer=setInterval(()=>{
   const elapsed=Math.floor((performance.now()-tick)/1000);
   el('clock').textContent=elapsed<58?'三节点复核中 · 已用 '+elapsed+' 秒 · 未签署':'即将完成钱包对照 · 请留在本页等候 MetaMask · 未签署';
  },500);
  const {review,seal,creationCall:tx}=await post('start',terms);
  clearInterval(timer);received=true;focused();
  const {head,expiresMs}=review;
  const fresh=()=>{const now=Date.now();focused();must(Math.abs(now-begin-(performance.now()-tick))<1000&&
   review.checkedMs>=begin&&review.checkedMs<=now&&now+15000<expiresMs&&review.firstMs>=begin&&review.firstMs-begin<=15000&&
    review.secondMs-review.firstMs>=61000&&review.secondMs<=review.checkedMs&&
    expiresMs<=Math.min(review.firstMs+120000,review.firstAnchor.timestamp*1000+120000,review.secondMs+30000)&&head.timestamp*1000<=now&&now-head.timestamp*1000<120000,'复核时间不足')};
  fresh();must(review.creationHash===hash&&review.maxCostWei==='89678256000000000'&&/^[a-f0-9]{64}$/.test(seal),'核验凭据不匹配');
  must(Object.keys(tx).sort().join(',')==='data,from,gas,maxFeePerGas,maxPriorityFeePerGas,nonce,value'&&
    tx.from===p.operator&&tx.value==='0x0'&&tx.nonce==='0x9'&&ethers.keccak256(tx.data)===hash&&
    ethers.dataLength(tx.data)===25948&&BigInt(tx.gas)===44839128n&&BigInt(tx.maxFeePerGas)===2000000000n&&BigInt(tx.maxPriorityFeePerGas)===1000000000n,'交易内容异常');
  must(signingDigest(tx)===terms.unsignedHash,'与本人预审的交易不一致');Object.freeze(tx);
  say('三端核对通过，正在与钱包只读对照','如未看到钱包弹窗，请留在本页。');
  const tag=ethers.toQuantity(head.number);
  const tip=async()=>must((await read('eth_getBlockByNumber','latest',false)).hash===head.hash,'钱包链头不一致');
  stage='identity';await identity();stage='tip';await tip();fresh();
  stage='comparison';const values=await Promise.all([read('eth_getTransactionCount',expected,'latest'),read('eth_getTransactionCount',expected,'pending'),
   read('eth_getBalance',expected,tag),read('eth_getCode',p.predictedGate,'pending'),read('eth_getCode',p.predictedChild,'pending'),
   read('eth_call',{...tx},tag),read('eth_estimateGas',{from:tx.from,value:tx.value,data:tx.data,nonce:tx.nonce},tag)]);
  const wallet={latest:String(walletQuantity(values[0])),pending:String(walletQuantity(values[1])),
   balance:String(walletQuantity(values[2])),gateEmpty:values[3]==='0x',childEmpty:values[4]==='0x',
   runtime:ethers.keccak256(values[5]),estimate:String(walletQuantity(values[6]))};
  must(wallet.latest==='9','已确认序号不是 9');
  must(wallet.pending==='9','待处理序号不是 9');
  must(wallet.balance===BigInt(review.balance).toString()&&BigInt(wallet.balance)>=89678256000000000n,'余额与固定区块不一致或不足');
  must(wallet.gateEmpty&&wallet.childEmpty,'预测合约地址已有代码');
  must(wallet.runtime===p.predictedGateRuntimeHash,'模拟创建代码不同');
  must(wallet.estimate===BigInt(review.estimate).toString(),'钱包与三节点的估算不同');
  await identity();await tip();fresh();
  stage='handoff';const proof=await post('present',{wallet,seal,head:head.hash,account:expected,creationHash:hash});presented=true;
  must(proof.until===expiresMs&&proof.seal===seal,'过期或参数变化');fresh();
  must(noDuplicate(),'已存在交接');localStorage.setItem(flag,'PRESENTING');must(localStorage.getItem(flag)==='PRESENTING','本机记录失败');
  const countdown=()=>{
   const left=Math.floor((expiresMs-Date.now())/1000);
   if(left<=0)say('本次预览已过期','如仍待确认，请在 MetaMask 拒绝。不要重复发起。');
   el('clock').textContent=left>0?'剩余 '+left+' 秒 · 不足以核对时请拒绝':'本次复核已过期。如钱包仍待确认，请拒绝。';
  };
  say('请本人决定是否在 MetaMask 确认部署','仅限 NCT · Sepolia · 创建合约 · 0 ETH · 最高网络费 0.089678256 SepoliaETH。如信息不符请拒绝。');
  countdown();timer=setInterval(countdown,250);fresh();
  opened=true;walletOpened=true;attention();
  const h=await w.request({method:'eth_sendTransaction',params:[{...tx,chainId:'0xaa36a7',type:'0x2'}]});
  must(/^0x[0-9a-f]{64}$/.test(h),'钱包返回异常');done=true;
  say(Date.now()<expiresMs?'钱包已返回交易标识，等待核对回执':'交易标识在截止后返回，暂停核查',h);clearInterval(timer);el('clock').textContent='不要重复提交。';
  await outcome('HASH',h);try{localStorage.setItem(flag,h)}catch{}
 }catch(e){
  done=true;clearInterval(timer);el('clock').textContent='';attention();
  if(received&&!presented&&!opened)try{await post('stopped',statusFlags())}catch{}
  const rejected=opened&&e.code===4001;
  say(rejected?'本人拒绝，本次已停止':opened?'钱包结果待核查':'已停止，未发起钱包交易请求',
   opened?'请勿重复操作。':e.message==='Failed to fetch'?'与本机核验服务的连接中断，需先核对留档。':String(e.message).slice(0,100));
  if(presented)await outcome(rejected?'REJECTED':opened?'UNKNOWN':'NOT_OPENED');
 }finally{if(screenLock&&!screenLock.released)screenLock.release().catch(()=>{})}
});
