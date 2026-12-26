// UInt UTC timestamps in ms; monotonic nanoseconds are compared before any rounding.
function systemClock(){return {wall:Date.now(),mono:process.hrtime.bigint()}}
function checkFiles(){
 const origin=fileURLToPath(new URL('../',import.meta.url));
 for(const [f,h] of pins)must(createHash('sha256').update(fs.readFileSync(path.resolve(origin,f))).digest('hex')===h,'evidence changed');
 return id(JSON.stringify(pins));
}
const receiptTypes={NCTDecision:[
 ['intentDigest','bytes32'],['reviewId','bytes32'],['precheck','bytes32'],['displayHash','bytes32'],
 ['session','bytes32'],['action','string'],['startedAtMs','uint256'],['preparedAtMs','uint256'],
 ['presentedAtMs','uint256'],['approvedAtMs','uint256'],['expiresAtMs','uint256']
].map(([name,type])=>({name,type}))};
function workflow(deps){
 const record=deps.record??(()=>{});
 const lab=p.chainId===31337;
 const evidence=()=>{const v=deps.readEvidence();must(v===id(JSON.stringify(pins)),'evidence changed');return v};
 function preview(){
  const snapshot=evidence(),call=p.calls.issue;
  const args=iface.decodeFunctionData('issue',call.data);
  must(args[0]===p.r.alice&&args[1]===12n&&args[2]===8n&&callHash(call)===call.digest,'call');
  const title=lab?'隔离演练 · 31337':'Sepolia 11155111 · 仅供提前核对';
  const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<title>Alice · 发行前预审</title><style>body{background:#edf3f0;color:#183934;font:16px/1.65 system-ui,sans-serif;margin:0}main{max-width:790px;margin:auto;padding:20px}section,header{background:white;border-radius:14px;margin-bottom:14px;padding:18px 24px}header{background:#123e38;color:white}h1{font-size:27px;margin:6px 0}h2{font-size:18px;margin:0 0 8px}p{margin:7px 0}strong{color:#984414}code{display:block;overflow-wrap:anywhere;font-size:14px}details{margin-top:10px}summary{cursor:pointer}</style>
<main><header>${title}<h1>Alice · 12 Base ＋ 8 Reward</h1>G1-03　/　总计 20 小时　/　预审不授权执行</header>
<section><h2>01　静态分配与签署人</h2><p>每单位对应 1 小时 G1 GPU 服务请求权。Base 101 不可出售，Reward 102 仅限合资格参与者转让。</p>
<p>仅 NCT 人工有权签署。Agent 不签名或广播。</p>NCT<code>${call.from}</code>Alice<code>${args[0]}</code>Lifecycle<code>${call.to}</code></section>
<section><h2>02　证明与交付</h2><p>模拟证明 v1，2026-12-20 出具，四中心各 25 小时，预留 25 小时。按原始材料计算，发行上限为 75，实时余额和可用额度尚待复核。</p>
<p>M-17 的 B 中心维护为 2026-12-24 至 12-25，早于 2027-01-04 至 01-06 的交付窗口。发行须早于 ${utc(cutoff)}，证明到期 ${utc(sec(a.expires))}。</p>
<details><summary>核对精确调用与证据摘要</summary>issue · 0 wei · 请求 ID<code>${args[3]}</code>分配摘要<code>${args[4]}</code>证明摘要<code>${args[5]}</code>调用摘要<code>${call.digest}</code>证据清单摘要<code>${snapshot}</code>calldata<code>${call.data}</code></details></section>
<section><h2>03　费用与下一阶段</h2><strong>原请求已取消。旧报价失效，本页无批准或送签功能。</strong><p>Gas 上限 × 最高费率不得超过 NCT 单独批准的费用总额和余额。此处不预填费用、nonce、区块或决定时间。</p>
<p>正式核对仍须重新读取三端状态，逐项确认精确调用、费用、时限及独立批准。任何冲突、撤销或过期均停止。</p></section></main></html>`;
  return Object.freeze({kind:'PREVIEW_ONLY',executionAuthorized:false,approvedAtMs:null,precheck:id(JSON.stringify([snapshot,id(html),p.request])),html});
 }
 async function open(ack,fees){
  const pre=preview();
  keys(ack,'kind precheck');must(ack.kind==='READ_ONLY_REVIEWED'&&ack.precheck===pre.precheck,'precheck mismatch');
  const f=structuredClone(fees);
  keys(f,'gasLimit maxFeePerGas maxPriorityFeePerGas maxCostWei');
  const {gasLimit,maxFeePerGas,maxPriorityFeePerGas,maxCostWei}=f;
  must(integer(gasLimit)&&gasLimit>0&&uint(maxFeePerGas)>0n&&uint(maxPriorityFeePerGas)<=uint(maxFeePerGas)
   &&BigInt(gasLimit)*uint(maxFeePerGas)<=uint(maxCostWei),'fee cap');
  const session=deps.challenge();must(hash(session),'session');
  let cancelled=false,used=false,last,blockMs=null;
  const start={...deps.clock()};
  const log={scope:lab?'SYNTHETIC_ONLY':'NCT',session,startedAtMs:start.wall,preparedAtMs:null,generatedAtMs:null,presentedAtMs:null,decisionAtMs:null,
   receivedAtMs:null,approvedAtMs:null,verifiedAtMs:null,reservedAtMs:null,handoffAtMs:null,executionAuthorized:false};
  function tick(){
   must(!cancelled,'cancelled');
   const x={...deps.clock()};must(integer(x.wall)&&typeof x.mono==='bigint','clock');
   must(x.wall>=(last??start).wall&&x.mono>=(last??start).mono,'clock rollback');last=x;
   must(x.wall-start.wall<=30000&&x.mono-start.mono<=30000000000n,'30000ms window exceeded');
   must(x.wall<cutoff*1000&&x.wall<sec(a.expires)*1000,'batch window');
   if(blockMs!==null)must(x.wall>=blockMs&&x.wall-blockMs<=120000,'block age');
   return x.wall;
  }
  const clock=()=>Math.floor(tick()/1000);
  const event=stage=>record(Object.freeze({...log,stage,elapsedNs:String(last.mono-start.mono)}));
  const guarded=async(name,batch)=>{tick();const res=await deps.exchange(name,batch);tick();return res};
  freshness(clock());event('started');
  const first=await collect(p,f,guarded,clock),n=first.nodes[0];
  blockMs=n.timestamp*1000;
  evidence();log.preparedAtMs=tick();
  const expiresAtMs=Math.min(start.wall+30000,blockMs+120000,cutoff*1000-1,sec(a.expires)*1000-1);
  const {chainId,from,to,data,value}=p.calls.issue;
  const tx=Object.freeze({chainId,from,to,data,value,nonce:n.nonce,gasLimit,maxFeePerGas,maxPriorityFeePerGas});
  const decision={kind:'NCT_EIP712',action,preparedAt:Math.floor(log.preparedAtMs/1000),expires:Math.floor(expiresAtMs/1000)+1,
    blockNumber:n.number,blockHash:n.hash,maxCostWei,signature:null};
  const packet={tx,signer:from,decision,nodes:first.nodes};
  const description=validate(p,packet,clock(),reviewOnly),{digest}=description;
  const ctx=Object.freeze({block:n.number,anchor:n.hash,preparedAtMs:log.preparedAtMs,expiresMs:expiresAtMs,digest,cap:maxCostWei});
  const html=show(p,tx,ctx),displayHash=id(html);
  const reviewId=id(JSON.stringify([session,pre.precheck,digest,displayHash,id(JSON.stringify(first.raw)),p.request]));
  log.generatedAtMs=tick();event('generated');
  let surface;
  async function current(){
   tick();must(await surface.current()===reviewId,'display invalid');tick();
  }
  try{
   surface=await deps.mount(Object.freeze({html,displayHash,reviewId}));
   await current();log.presentedAtMs=tick();
   await surface.arm();tick();event('presented');
  }catch(err){cancelled=true;event('presentation stopped');throw err}

  const base=Object.freeze({intentDigest:digest,reviewId,precheck:pre.precheck,displayHash,session,action,
   startedAtMs:start.wall,preparedAtMs:log.preparedAtMs,presentedAtMs:log.presentedAtMs,expiresAtMs});
  const domain={...description.domain,name:'BencaoChain Alice independent decision',version:'2'};
  let issued=false,expectedDigest;
  // The isolated host captures one decision. No client-supplied timestamp or payload.
  async function capture(){
   must(!used&&!issued,'closed');issued=true;
   try{
    must(arguments.length===0,'unexpected arguments');
    await current();
    const click=structuredClone(await surface.take());
    const sampled=tick();
    keys(click,'choice reviewId displayHash atMs');
    must(click.choice==='APPROVE_EXACT'&&click.reviewId===reviewId&&click.displayHash===displayHash,'decision origin');
    const at=click.atMs;
    must(integer(at)&&at>=log.presentedAtMs&&at<=sampled&&at<=expiresAtMs,'decision time');
    await current();exact();log.decisionAtMs=at;
    const message={...base,approvedAtMs:at};
    const payload=TypedDataEncoder.getPayload(domain,receiptTypes,message);
    expectedDigest=TypedDataEncoder.hash(domain,receiptTypes,message);
    tick();event('decision captured, unverified');
    return structuredClone({payload,decisionDigest:expectedDigest,executionAuthorized:false});
   }catch(err){cancelled=true;event('decision stopped');throw err}
  }
  function authenticate(answer){
   keys(answer,'choice reviewId displayHash intentDigest approvedAtMs signature');
   must(answer.choice==='APPROVE_EXACT'&&answer.reviewId===reviewId&&answer.displayHash===displayHash&&answer.intentDigest===digest,'review mismatch');
   const at=answer.approvedAtMs;
   must(integer(at)&&at===log.decisionAtMs&&at>=log.presentedAtMs&&at<=log.receivedAtMs&&at<=expiresAtMs,'decision time');
   const message={...base,approvedAtMs:at};
   const decisionDigest=TypedDataEncoder.hash(domain,receiptTypes,message);
   must(expectedDigest===decisionDigest,'decision digest');
   if(lab){
    must(answer.signature===null&&deps.lookup(decisionDigest)===from,'fixture approval');
   }else{
    must(isHexString(answer.signature,65)&&verifyTypedData(domain,receiptTypes,message,answer.signature)===from,'NCT identity');
   }
   return decisionDigest;
  }
  function exact(){
   evidence();must(validate(p,packet,clock(),reviewOnly).digest===digest,'intent changed');
   finalCheck(p,tx,tx,ctx,html,displayHash);
  }
  async function finish(answer,human){
   must(!used,'closed');used=true;
   try{
    log.receivedAtMs=tick();must(expectedDigest,'missing capture');must(typeof human==='function','handoff');
    const reply=structuredClone(answer);
    await current();const approved=authenticate(reply);
    log.verifiedAtMs=tick();log.approvedAtMs=reply.approvedAtMs;event('verified');
    exact();
    const second=await collect(p,f,guarded,clock);
    must(same(stable(first.nodes),stable(second.nodes)),'state changed');
    must(authenticate(reply)===approved,'revoked');
    await current();exact();const at=tick();
    deps.commit(scope(p),{state:'RESERVED',at,reviewId,displayHash,approvalDigest:approved,callDigest:p.calls.issue.digest,
      preparedAtMs:log.preparedAtMs,presentedAtMs:log.presentedAtMs,decisionAtMs:log.decisionAtMs,approvedAtMs:log.approvedAtMs,receivedAtMs:log.receivedAtMs,verifiedAtMs:log.verifiedAtMs});
    log.reservedAtMs=tick();await current();
    must(authenticate(reply)===approved,'revoked');
    const copy=Object.freeze({...tx});exact();finalCheck(p,copy,tx,ctx,html,displayHash);
    log.handoffAtMs=tick();
    const result=await human(copy);
    await current();event('callback returned');return result;
   }catch(err){event(log.handoffAtMs===null?'stopped':'outcome uncertain');throw err}
  }
  return Object.freeze({html,displayHash,reviewId,digest,approvedAtMs:null,executionAuthorized:false,
    preparedAtMs:log.preparedAtMs,expiresAtMs,presentedAtMs:log.presentedAtMs,capture,
    cancel(){cancelled=true},finish});
 }
 return {preview,open};
}
