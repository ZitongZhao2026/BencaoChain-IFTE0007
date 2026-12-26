'use strict';
const el=k=>document.getElementById(k),button=el('start'),wallets=new Set();
const expected='0xff91779312f2bd0a21c6878c0b5eff33ad2dd768';
const target='0x6875d48866b31FE6BCF5c41B951d5703494450EC',gate='0xCFE4774cCBD2149399622d83357338E9c9F435f8';
const gateHash='0xb07ad05067f753ffece591c01a8baba36c20167c4c8fe2a289790096d0cc072b';
const tokenHash='0xc316d4748507fb62e678f20b5a324a793fe2a2312f4b441b5dd929cff4c7b21d';
const hash='0xc7cd6b36e38f8512f1f9d9d57cbb83aab8867f357e286672137978837bef061e';
const ref='0x12ba2fa15c5ae100b7560d3de4584fc6387b31b2227209984cb9da74c80cb399';
const commitment='0x1f5d8bf747ddec7136f89c156155ddac05205769475b7c52ce046fbe2f9a1801';
const flag='G1-COURSE-DEMO:11155111:attest:'+ref;
let terms;
const blocks=[];
const noDuplicate=()=>!localStorage.getItem(flag);
const signingDigest=tx=>ethers.Transaction.from({chainId:11155111,type:2,nonce:1,to:tx.to,accessList:[],value:0n,gasLimit:BigInt(tx.gas),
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
 must(a.length===1&&a[0].toLowerCase()===expected,'需只连接独立核验员 Verifier');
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
  must(p.batch==='G1-COURSE-DEMO'&&p.unsignedHash===hash&&p.proof===commitment&&p.chain===11155111&&p.requestID===ref,'登记范围不匹配');
  const raw=data.call;validate(raw);
  terms=Object.freeze({action:'CONDITIONAL_APPROVAL_ONE_ATTEST_ONLY_PERSONAL_WALLET_CONFIRMATION_REQUIRED',
   requestID:ref,unsignedHash:hash,chain:11155111,account:expected,target,method:'attest',proof:commitment,version:1,
   hours:[25,25,25,25],bondPence:[5000,5000,5000,5000],escrowPence:30000,expires:1799193600,limit:75,issuance:0,
   valueWei:'0',nonce:1,gas:1800000,maxFee:'1500000000',priority:'1000000000',maxCostWei:'2700000000000000'});
  must(JSON.stringify(terms)===JSON.stringify(data.humanTerms),'审批条款与锁定交易不一致');
  show('terms',{'网络和操作':'Sepolia · 11155111 · attest · 序号 1','核验员 Verifier':raw.from,'目标合约':target,
  '模拟担保':'A、B、C、D 各 25 GPU 小时、各 £50 保证金，另有 £300 使用费托管。预留一个中心的 25 小时。',
  '登记结果':'可发行上限 0 → 75，模拟托管 £0 → £300。累计发行 0，Alice 余额仍为 0 / 0。',
  '证明到期':'2027 年 1 月 6 日 00:00 UTC · 版本 1','转入金额':'0 ETH','最高网络费':'0.0027 SepoliaETH · 仅测试币',
  '费用参数':'Gas 上限 1,800,000 · 单价上限 1.5 gwei · 优先费上限 1 gwei'});
  show('more',{'维护记录':'M-17 · B 中心维护已于 2026-12-25 00:00 UTC 结束，不与 2027 年 1 月 6 日至 8 日的服务期重叠。','证明摘要':commitment,'请求编号':ref,'未签交易摘要':hash,'完整调用数据':raw.data});
  must(data.phase==='ready'&&noDuplicate(),'已有核验记录，禁止重复提交');
  w=[...wallets][0];await identity();must(!changed&&wallets.size===1,'身份变化');
  say('核验员身份匹配 · 等候本人审阅','上次因节点相差两个区块而停止，未请求签名。此次需本人重新批准，尚未启动核验。');
  button.disabled=false;
 }catch(e){say('已停止',e.message)}
}
function validate(tx){
 must(Object.keys(tx).sort().join(',')==='data,from,gas,maxFeePerGas,maxPriorityFeePerGas,nonce,to,value'&&
  ethers.getAddress(tx.from).toLowerCase()===expected&&tx.to===target&&tx.nonce==='0x1'&&tx.value==='0x0'&&
  BigInt(tx.gas)===1800000n&&BigInt(tx.maxFeePerGas)===1500000000n&&BigInt(tx.maxPriorityFeePerGas)===1000000000n,'账户或费用不符');
 const iface=new ethers.Interface(['function attest(uint256[4],uint256[4],uint256,bytes32,uint256)']);
 must(tx.data===iface.encodeFunctionData('attest',[[25,25,25,25],[5000,5000,5000,5000],30000,commitment,1799193600])&&signingDigest(tx)===hash,'调用或摘要不符');
}
setTimeout(init,500);
function focused(){
 const f=statusFlags();must(f.topLevel,'当前页面嵌套在其他页面中');must(!f.changed,'钱包发出状态变化通知 '+f.walletEvent);
 must(f.visible,'核验页已被隐藏');must(f.focused,'登记窗口未取得焦点。未向钱包发起交易。');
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
 started=true;button.disabled=true;
 button.textContent='已收到点击，请保持页面在前台';
 say('正在核对本人操作和账户','尚未请求签名。请等待核验结果。');let opened=false,presented=false,screenLock,received=false;
 let begin,tick;
 try{
  focused();await identity();focused();
  must(noDuplicate(),'已有本机记录');
  try{screenLock=await navigator.wakeLock?.request('screen')}catch{}
  await readyWindow();await identity();focused();must(noDuplicate(),'已有历史交接，请停止');
  begin=Date.now();tick=performance.now();
  say('正在核对三节点与登记模拟','请保持电脑开盖、此页在前台。两轮核验间隔至少 61 秒。'+(screenLock?'已临时保持屏幕唤醒。':''));
  const release=()=>{if(screenLock&&!screenLock.released)screenLock.release().catch(()=>{})};
  setTimeout(release,135000);
  timer=setInterval(()=>{
   const elapsed=Math.floor((performance.now()-tick)/1000);
   el('clock').textContent=elapsed<58?'三节点复核中 · 已用 '+elapsed+' 秒 · 未签署':'即将完成钱包对照 · 请留在本页等候 MetaMask · 未签署';
  },500);
  const {review,seal,call:tx}=await post('start',terms);
  clearInterval(timer);received=true;focused();
  const {head,expiresMs}=review;
  const fresh=()=>{const now=Date.now();focused();must(Math.abs(now-begin-(performance.now()-tick))<1000&&
   review.checkedMs>=begin&&review.checkedMs<=now&&now+15000<expiresMs&&review.firstMs>=begin&&review.firstMs-begin<=15000&&
    review.secondMs-review.firstMs>=61000&&review.secondMs<=review.checkedMs&&
    expiresMs<=Math.min(review.firstMs+120000,review.firstAnchor.timestamp*1000+120000,review.secondMs+30000)&&head.timestamp*1000<=now&&now-head.timestamp*1000<120000,'复核时间不足')};
  fresh();must(review.unsignedHash===hash&&review.requestID===ref&&review.maxCostWei===terms.maxCostWei&&/^[a-f0-9]{64}$/.test(seal),'复核凭据不匹配');
  validate(tx);Object.freeze(tx);
  say('三端核对通过，正在与钱包只读对照','如未看到钱包弹窗，请留在本页。');
  const tag=ethers.toQuantity(head.number);
  const compareHead=async kind=>{
   const h=await read('eth_getBlockByNumber',kind==='fixed'?tag:'latest',false);
   must(h&&/^0x[0-9a-f]{64}$/.test(h.hash),'钱包没有返回可核对的区块');
   const number=Number(walletQuantity(h.number));
   must(Number.isSafeInteger(number),'区块高度无效');
   blocks.push({kind,number,hash:h.hash});
   must(number===head.number&&h.hash===head.hash&&h.parentHash===head.parentHash&&walletQuantity(h.timestamp)===BigInt(head.timestamp),
     '钱包区块不一致 · 钱包 '+number+' / 三节点 '+head.number);
   fresh();
  };
  stage='identity';await identity();stage='tip';await compareHead('fixed');await compareHead('before');
  stage='comparison';const values=await Promise.all([read('eth_getTransactionCount',expected,'latest'),read('eth_getTransactionCount',expected,'pending'),
   read('eth_getBalance',expected,tag),read('eth_getCode',gate,'pending'),read('eth_getCode',target,'pending'),
   read('eth_call',{...tx},tag),read('eth_estimateGas',{from:tx.from,to:tx.to,value:tx.value,data:tx.data,nonce:tx.nonce},tag)]);
  const wallet={latest:String(walletQuantity(values[0])),pending:String(walletQuantity(values[1])),
   balance:String(walletQuantity(values[2])),gateHash:ethers.keccak256(values[3]),tokenHash:ethers.keccak256(values[4]),
   trial:values[5]==='0x',estimate:String(walletQuantity(values[6]))};
  must(wallet.latest==='1'&&wallet.pending==='1','核验员序号已变化');
  must(wallet.balance===BigInt(review.balance).toString()&&BigInt(wallet.balance)>=BigInt(terms.maxCostWei),'余额不同或不足');
  must(wallet.gateHash===gateHash&&wallet.tokenHash===tokenHash&&wallet.trial,'合约代码或登记模拟不匹配');
  must(wallet.estimate===BigInt(review.estimate).toString(),'钱包与三节点的估算不同');
  await identity();stage='tip';await compareHead('after');fresh();
  stage='handoff';const proof=await post('present',{wallet,blocks,seal,head:head.hash,account:expected,unsignedHash:hash,requestID:ref});presented=true;
  must(proof.until===expiresMs&&proof.seal===seal,'过期或参数变化');fresh();
  must(noDuplicate(),'已存在交接');localStorage.setItem(flag,'PRESENTING');must(localStorage.getItem(flag)==='PRESENTING','本机记录失败');
  const countdown=()=>{
   const left=Math.floor((expiresMs-Date.now())/1000);
   if(left<=0)say('本次预览已过期','如仍待确认，请在 MetaMask 拒绝。不要重复发起。');
   el('clock').textContent=left>0?'剩余 '+left+' 秒 · 不足以核对时请拒绝':'本次复核已过期。如钱包仍待确认，请拒绝。';
  };
  say('请本人决定是否在 MetaMask 确认本次登记','Verifier · Sepolia · attest · 目标 0x6875…50EC · 0 ETH · 最高网络费 0.0027 SepoliaETH。如信息不符请拒绝。');
  countdown();timer=setInterval(countdown,250);fresh();
  opened=true;walletOpened=true;attention();
  const h=await w.request({method:'eth_sendTransaction',params:[{...tx,chainId:'0xaa36a7',type:'0x2'}]});
  must(/^0x[0-9a-f]{64}$/.test(h),'钱包返回异常');done=true;
  say(Date.now()<expiresMs?'钱包已返回交易标识，等待核对回执':'交易标识在截止后返回，暂停核查',h);clearInterval(timer);el('clock').textContent='不要重复提交。';
  await outcome('HASH',h);try{localStorage.setItem(flag,h)}catch{}
 }catch(e){
  done=true;clearInterval(timer);el('clock').textContent='';button.textContent='本次已停止，请勿重复操作';attention();
  if(received&&!presented&&!opened)try{await post('stopped',{...statusFlags(),blocks})}catch{}
  const rejected=opened&&e.code===4001;
  say(rejected?'本人拒绝，本次已停止':opened?'钱包结果待核查':'已停止，未发起钱包交易请求',
   opened?'请勿重复操作。':e.message==='Failed to fetch'?'与本机核验服务的连接中断，需先核对留档。':String(e.message).slice(0,100));
  if(presented)await outcome(rejected?'REJECTED':opened?'UNKNOWN':'NOT_OPENED');
 }finally{if(screenLock&&!screenLock.released)screenLock.release().catch(()=>{})}
});
