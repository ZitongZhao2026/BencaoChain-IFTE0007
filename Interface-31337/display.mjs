// Trusted host only. No scripts, providers or signer exposed to the document.
import {id} from 'ethers';
export async function mount(page,model,offset=0){
 if(id(model.html)!==model.displayHash||!Number.isSafeInteger(offset))throw Error('source mismatch');
 await page.setContent(model.html,{waitUntil:'load'});
 const handle=await page.evaluateHandle(async({model,offset})=>{
  const expected=new DOMParser().parseFromString(model.html,'text/html');
  if(document.documentElement.outerHTML!==expected.documentElement.outerHTML)throw Error('DOM mismatch');
  const doc=document.documentElement,fields=[...document.querySelectorAll('dd[data-key]')];
  const check=document.getElementById('read'),yes=document.getElementById('decide'),no=document.getElementById('reject');
  if(fields.length!==28||new Set(fields.map(f=>f.dataset.key)).size!==28||!check.disabled||check.checked||!yes.disabled)throw Error('initial controls');
  let stopped='',armed=false,ack=false,taken=false,decision=null;
  const seen=new Set(),stop=reason=>{stopped||=reason};
  const observer=new MutationObserver(()=>stop('DOM changed'));
  const observe=()=>observer.observe(document,{attributes:true,subtree:true,childList:true,characterData:true});
  observe();
  function enable(el,value){
   if(observer.takeRecords().length)stop('DOM changed');
   if(stopped)return;
   observer.disconnect();el.disabled=!value;observe();
  }
  const css=()=>JSON.stringify([...document.styleSheets].map(s=>[s.disabled,...[...s.cssRules].map(r=>r.cssText)]));
  const originalCSS=css();
  const live=()=>{
   if(css()!==originalCSS||document.adoptedStyleSheets.length)stop('style changed');
   if(document.visibilityState!=='visible'||!document.hasFocus()||!doc.isConnected||doc.scrollWidth>innerWidth+1)stop('hidden or clipped');
   if(observer.takeRecords().length)stop('DOM changed');
   if(armed&&check.checked!==ack)stop('unchecked state');
   if(stopped)throw Error(stopped);
   return model.reviewId;
  };
  for(const e of ['blur','pagehide','beforeunload','resize'])window.addEventListener(e,()=>stop(e));
  document.addEventListener('visibilitychange',()=>stop('visibility'));
  const hit=(el,x,y)=>el.contains(document.elementFromPoint(x,y));
  function visible(el){
   const b=el.getBoundingClientRect(),style=getComputedStyle(el);
   if(b.width<=0||b.height<=0||style.visibility!=='visible'||style.display==='none'||+style.opacity!==1)return false;
   if(b.top<0||b.bottom>innerHeight||b.left<0||b.right>innerWidth)return false;
   return hit(el,b.left+b.width/2,b.top+b.height/2);
  }
  function scan(){
   live();
   for(const f of fields){
    if(seen.has(f.dataset.key))continue;
    const range=document.createRange();range.selectNodeContents(f);
    const lines=[...range.getClientRects()].filter(r=>r.width>0);
    if(!lines.length)throw Error('missing text');
    // Long calldata can span several viewports. Require each text line in view.
    for(const [i,b] of lines.entries()){
     if(b.top>=0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth&&[.05,.5,.95].every(a=>hit(f,b.left+b.width*a,b.top+b.height/2))){
      const key=f.dataset.key+'/'+i;seen.add(key);
     }
    }
    if(lines.every((_,i)=>seen.has(f.dataset.key+'/'+i)))seen.add(f.dataset.key);
   }
   const n=fields.filter(f=>seen.has(f.dataset.key)).length;
   if(armed&&n===28&&check.disabled&&!decision)enable(check,true);
   return n;
  }
  const frames=async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return scan()};
  await document.fonts.ready;
  const first=await frames();
  if(first<1||!visible(document.querySelector('h1')))throw Error('not presented');
  const firstFrameMs=Date.now(),firstMono=performance.now();
  let armMono,ackMono;
  addEventListener('scroll',()=>{if(!stopped)frames().catch(e=>stop(e.message))},{passive:true});
  check.addEventListener('click',e=>{
   if(!e.isTrusted||!armed||check.disabled||!visible(check)||decision||e.timeStamp<armMono)return stop('invalid acknowledgement');
   ack=check.checked;ackMono=e.timeStamp;live();enable(yes,ack);
  });
  no.addEventListener('click',()=>stop('rejected'));
  yes.addEventListener('click',e=>{
   const utc=Date.now(),mono=performance.now();
   if(!e.isTrusted||!armed||!ack||!check.checked||yes.disabled||decision||!visible(yes)||e.timeStamp<ackMono||mono<firstMono||utc<firstFrameMs)return stop('invalid interaction');
   if(scan()!==28)return stop('incomplete');
   decision={choice:'APPROVE_EXACT',reviewId:model.reviewId,displayHash:model.displayHash,atMs:utc+offset};
   enable(yes,false);enable(check,false);
   info.clickUTC=utc;info.clickMono=mono;info.eventMono=e.timeStamp;info.trusted=e.isTrusted;
  });
  const info={firstFrameMs,firstMono,first,offset};
  return {
   arm(){live();if(armed)throw Error('already armed');armMono=performance.now();armed=true;scan()},
   current:live,frames,
   take(){live();if(!decision||taken)throw Error('no fresh decision');taken=true;return {...decision}},
   inspect(){return {...info,seen:scan(),ack,armed,disabled:yes.disabled}}
  };
 },{model,offset});
 const invoke=method=>handle.evaluate((host,key)=>host[key](),method);
 return Object.freeze(Object.fromEntries(['current','arm','take','frames','inspect'].map(k=>[k,()=>invoke(k)])));
}
