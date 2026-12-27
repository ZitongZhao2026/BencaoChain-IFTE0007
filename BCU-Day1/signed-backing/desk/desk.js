'use strict';
const el=s=>document.querySelector(s),button=el('button'),key=el('meta[name=session]').content;
const session=ethers.hexlify(ethers.randomBytes(20)).slice(2),wallets=new Set();
let info,w,index=0,changed=false,watch=false,phase='启动',terminated=false;
const check=(b)=>{if(!b)throw Error('STOP')};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const post=async(path,x={})=>{
 const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Review':key},body:JSON.stringify({...x,index,session})});
 check(r.ok);return r.json();
};
function display(title,hint=''){el('#status').textContent=title;el('#hint').textContent=hint}
function stop(e){if(terminated)return;if(e?.code&&Number.isInteger(e.code))phase+=' RPC '+e.code;changed=true;terminated=true;button.hidden=true;el('#status').className='bad';display('已安全停止 · '+phase,'不要重复请求。已提交或结果未知的交易将单独核对。');post('notice',{note:'client stopped at '+phase}).catch(()=>{})}
function action(label){return new Promise(resolve=>{button.textContent=label;button.hidden=false;button.onclick=e=>{if(e.isTrusted&&!terminated&&!button.hidden){button.hidden=true;button.onclick=null;resolve()}}})}
function showStep(){
 document.querySelectorAll('li').forEach((li,i)=>li.className=i<index?'done':i===index?'active':'');
 el('#role').textContent=index===4?'三节点核验通过':(index?'NCT　':'Verifier　')+info.owner;
 el('#facts').textContent='';el('#raw').textContent='';
}
window.addEventListener('eip6963:announceProvider',event=>{
 const {provider,info:i}=event.detail||{};
 if(i?.rdns!=='io.metamask'||!provider?.isMetaMask||wallets.has(provider))return;
 wallets.add(provider);if(wallets.size>1){changed=true;stop()}
});
window.dispatchEvent(new Event('eip6963:requestProvider'));
const read=(method,...params)=>{
 check(!changed&&wallets.size===1&&['eth_chainId','eth_accounts','eth_getTransactionCount','eth_getBalance','eth_getBlockByNumber','eth_getCode','eth_call','eth_estimateGas'].includes(method));
 return w.request({method,params}).catch(e=>{phase+=' '+method+' '+(params.at(-1)==='pending'?'pending':'');throw e});
};
function count(v){
 check((typeof v==='number'&&v>=0)||(typeof v==='string'&&/^(?:0x(?:0|[1-9a-fA-F][a-fA-F0-9]*)|0|[1-9][0-9]*)$/.test(v)));
 const n=Number(v);check(Number.isSafeInteger(n)&&n>=0);return n;
}
async function identity(){
 check(await read('eth_chainId')==='0xaa36a7');
 const a=await read('eth_accounts');
 check(a.length===1&&ethers.getAddress(a[0])===info.owner&&!changed);
 return {account:info.owner,chainId:11155111};
}
async function checkID(){
 phase='核验员身份';const id=await identity(),v=info.owner;phase='委托及序号读取';
 const [marker,seq,latest]=await Promise.all([read('eth_getCode',v,'pending'),read('eth_getTransactionCount',v,'pending'),read('eth_getTransactionCount',v,'latest')]);
 phase='核验员委托标记';check(marker.toLowerCase()===info.marker);phase='核验员序号 '+count(seq)+' / '+count(latest);check(count(seq)===count(latest)&&count(seq)===info.verifierNonce);phase='三节点核验';
 return {...id,marker:marker.toLowerCase(),seq:count(seq)};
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
 check(block.hash===t.tag.hash&&code==='0x'&&BigInt(balance)===BigInt(liveBalance)&&Number(gas)>0&&Number(gas)<=t.p.gasLimit);
 if(t.view)check(ethers.keccak256(view)===t.view.hash&&sim==='0x'&&ethers.keccak256(liveCode)===t.gateCodeHash);
 else check(ethers.keccak256(sim)===t.gateCodeHash&&liveCode==='0x'&&await read('eth_getCode',t.token,'pending')==='0x');
 return {...await identity(),block:block.hash,latest:count(latest),pending:count(pending),balance:ethers.toQuantity(balance),boundReview:t.boundReview};
}
async function account(){
 watch=false;phase='核对网络与账户';const role=index?'NCT':'Verifier';
 for(;;){
  const chain=await read('eth_chainId'),acc=await read('eth_accounts');
  if(chain!=='0xaa36a7'){
   display('请在 MetaMask 选择 Sepolia','仅允许 Sepolia 11155111。');await delay(2500);continue;
  }
  if(acc.length===1&&ethers.getAddress(acc[0])===info.owner)break;
  display('请仅连接 '+role+' 账户','在弹出的账户列表只保留 '+role+'，核对上方地址。无需签名。');
  await post('notice',{note:'select '+role});
  if(acc.length===0){try{await w.request({method:'eth_requestAccounts',params:[]})}catch(e){if(e.code===4001)throw e;await action('打开账户连接');await w.request({method:'eth_requestAccounts',params:[]})}}
  else{
   try{await w.request({method:'wallet_requestPermissions',params:[{eth_accounts:{}}]})}
   catch(e){if(e.code===4001)throw e;await action('在 MetaMask 选择 '+role);await w.request({method:'wallet_requestPermissions',params:[{eth_accounts:{}}]})}
  }
  await delay(450);
  const selected=await read('eth_accounts');
  if(selected.length!==1||ethers.getAddress(selected[0])!==info.owner){
   display('当前未单独连接 '+role,'请在 MetaMask 中仅选择上方账户，随后在这里核对。');
   await action('核对已连接账户');
  }
 }
 await delay(800);await identity();watch=true;
}
async function front(){
 if(document.hidden){display('请回到本页面','准备就绪后会打开 MetaMask。');while(document.hidden)await delay(400)}
 check(!changed&&!terminated);
}
function fresh(t){check(!changed&&!document.hidden&&!terminated&&wallets.size===1&&Date.now()>=t&&Date.now()-t<=30000)}
async function userRequest(method,params,digest){
 phase='MetaMask 本人确认';
 display(index?'请在 MetaMask 核对并确认本次交易':'请在 MetaMask 审阅担保签名',index?'只接受直接 Type 2 交易。逐项核对金额、目标、方法、费用和有效期。不接受智能账户升级。':'仅允许 RegisterBacking 消息。没有手续费或账户委托。');
 let status='UNKNOWN',signature,hash;
 try{
  const v=await w.request({method,params});
  if(index&&ethers.isHexString(v,32)){status='HASH';hash=v}
  else if(!index&&!changed&&ethers.isHexString(v,65)&&ethers.recoverAddress(digest,v)===info.owner){signature=ethers.Signature.from(v).serialized;status='SIGNED'}
 }catch(e){if(e.code===4001)status='REJECTED'}
 phase=index?'交易回执及状态复核':'验签';
 display(index?'等待上链并核对三节点回执':'正在验证签名',hash||'不会自动重发。');
 const r=await post('result',{status,signature,hash,digest});
 check(r.index===index+1);
 el('#history').textContent+=['担保签名已验真','部署与登记已核验','事前批准已核验','发行与余额已核验'][index]+'　'+(hash||digest)+'\n';
 // A verified receipt ends this operation. Rebind the wallet before any further checks.
 watch=false;index=r.index;
 if(index>1&&index<4){
  phase='回执后重新核验网络与账户';
  check(!terminated&&wallets.size===1);
  changed=false;watch=true;
  await identity();await delay(600);await identity();check(!changed);
  watch=false;
 }
}
async function verify(){
 phase='担保消息校验';const digest=checkMessage();
 el('#facts').textContent=['RegisterBacking  ·  EIP-712  ·  0 Gas','每中心 25 小时及 £50 模拟保证金，共四中心，托管 £300，上限 75 小时。','登记截止　'+new Date(info.statement.until*1000).toISOString(),'签名摘要　'+digest,'核验合约　'+info.targets[1]].join('\n');
 el('#raw').textContent=JSON.stringify(info.statement.payload,null,2);
 display('核验 Verifier 和担保证明','正在完成两轮三节点核验，约 80 秒。请保持页面可见。');
 const r=await post('check',{...await checkID(),digest});
 phase='固定区块和 NCT 序号';const [b,n,p,c]=await Promise.all([read('eth_getBlockByNumber',ethers.toQuantity(r.head.number),false),read('eth_getTransactionCount',info.nct,'latest'),read('eth_getTransactionCount',info.nct,'pending'),read('eth_getCode',info.nct,'pending')]);
 check(c==='0x'&&count(n)===count(p)&&count(n)===info.nonce&&b.hash===r.head.hash&&digest===r.digest);
 const id=await checkID();await front();fresh(r.checkedAt);
 const lock=await post('lock',{...id,block:b.hash,nctNonce:count(n),digest});check(lock.digest===digest);await identity();fresh(r.checkedAt);
 return userRequest('eth_signTypedData_v4',[info.owner,JSON.stringify(info.statement.payload)],digest);
}
async function transaction(){
 info.step=['','deploy','approve','execute'][index];
 phase='精确交易三节点实时复核';
 const label=['','部署并登记担保','链上批准 Alice','执行 Alice 发行'][index];
 display('正在复核 · '+label,'三节点必须分别通过模拟和费用检查。约需 1 至 2 分钟，请保持页面可见。');
 el('#facts').textContent=['Sepolia ETH 转账 0  ·  仅 Type 2','本次最高费用　'+(index===1?'0.09828462':'0.003')+' Sepolia ETH','审批合约　'+info.targets[0],'代币合约　'+info.targets[2],'Alice　'+info.alice,'12 Base + 8 Reward，只有第 4 步会发行。'].join('\n');
 const t=await post('check',await identity()),digest=unsigned(t),p=t.p;
 check(t.gate===info.targets[0]&&t.adapter===info.targets[1]&&t.token===info.targets[2]&&t.recipient===info.alice&&p.nonce===13+index);
 check(t.method===['','constructor','approveAlice','executeAlice'][index]&&p.to===(index===1?null:t.gate));
 check(p.gasLimit===(index===1?49142310:1500000)&&p.maxFeePerGas==='2000000000'&&p.maxPriorityFeePerGas==='1000000000'&&p.until*1000>Date.now()+300000);
 el('#facts').textContent+='\n'+t.method+'　序号 '+p.nonce+'　Gas '+p.gasLimit+'　最高 2 gwei / 优先费 1 gwei\n最迟入块（不含） '+new Date(p.until*1000).toISOString()+'\n未签名摘要 '+digest;
 el('#raw').textContent=JSON.stringify(p,null,2);
 phase='浏览器与三节点交叉核对';const result=await crossCheck(t);await front();fresh(t.checkedAt);
 const released=await post('lock',result);check(released.digest===digest);await identity();fresh(t.checkedAt);
 const tx={...t.tx,chainId:'0xaa36a7',type:'0x2',nonce:ethers.toQuantity(p.nonce),accessList:[]};
 return userRequest('eth_sendTransaction',[tx],digest);
}
async function main(){
 info=await post('info');check(info.state==='ready'&&Array.isArray(info.history)&&info.index===info.history.length&&info.index<4);
 index=info.index;el('#history').textContent=info.history.map(x=>x+'\n').join('');
 for(let i=0;i<60&&!wallets.size;i++)await delay(120);
 check(wallets.size===1);w=[...wallets][0];
 for(const event of ['accountsChanged','chainChanged','disconnect'])w.on(event,()=>{if(watch)changed=true});
 await post('begin');
 while(index<4){
  phase='等待工作台可见';info.owner=index?info.nct:info.owner;showStep();await front();await account();
  if(index)await transaction();else await verify();
 }
 showStep();display('已完成 · 四步全部核验通过','一份链下签名和三笔 Sepolia 交易。Alice 持有 12 Base 与 8 Reward。无需再次操作。');
}
main().catch(stop);
