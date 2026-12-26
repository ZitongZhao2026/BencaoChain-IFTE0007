// Each interval includes both endpoints. Cover the complete history in order.
import assert from 'node:assert/strict';
import {toQuantity} from 'ethers';
export function history(first,last,addresses){
 assert(Number.isSafeInteger(first)&&Number.isSafeInteger(last)&&first>=0&&first<=last);
 assert(addresses.length===2&&new Set(addresses).size===2);
 const parts=[];
 for(let n=first;n<=last;n+=40){
  const end=Math.min(last,n+39);
  if(parts.length)assert.equal(Number(parts.at(-1).toBlock)+1,n);
  parts.push({fromBlock:toQuantity(n),toBlock:toQuantity(end),address:[...addresses]});
 }
 assert.equal(Number(parts[0].fromBlock),first);assert.equal(Number(parts.at(-1).toBlock),last);
 assert.equal(parts.reduce((a,p)=>a+Number(p.toBlock)-Number(p.fromBlock)+1,0),last-first+1);
 return parts;
}
