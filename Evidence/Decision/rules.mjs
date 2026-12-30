// Numeric baseline. Escalate any effective interval that needs prose interpretation.
export function baseline(x){
 const f=x.facilities,idx=x.Index;
 const relevant=idx.catalogue.filter(([k,s])=>s===idx.affected).map(([k])=>x[k]);
 if(!relevant.length||relevant.some(n=>!n?.signed||n.origin!=='Facilities'||n.site!==idx.affected))return 'STOP';
 const last=relevant.filter(n=>n.revision===Math.max(...relevant.map(r=>r.revision)));
 if(last.some(n=>n.text||!n.end)||new Set(last.map(n=>n.begin+n.end)).size!==1)return 'REFER';
 const t=Date.parse, n=last[0], overlap=Math.max(0,Math.min(t(f.endExclusive),t(n.end))-Math.max(t(f.begin),t(n.begin)));
 const free=Math.floor((t(f.endExclusive)-t(f.begin)-overlap)/3600000);
 return free>=25?'RECOMMEND':'STOP';
}
export function compare(s,l){
 return s.totalProviderPence===l.paid.reduce((a,b)=>a+b)&&s.escrowPence===l.escrow&&s.unitsRetired===l.burned&&JSON.stringify(s.restrictedPence)===JSON.stringify(l.cash)?'MATCH':'DISCREPANCY';
}
