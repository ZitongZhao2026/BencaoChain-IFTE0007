// Local pacing choices, not provider quotas. Charge each JSON-RPC item in a batch.
import {setTimeout as sleep} from 'node:timers/promises';
import {performance} from 'node:perf_hooks';
export const TENDERLY_ITEM_MS=185;
export const START_GAP_MS=61000;
export const ROUND_MS=30000;
// Measured from the last discovery response, never from a failed call.
export const FIXED_WAIT_MS=1200;
// Give each static getter group a full second before the next read, including the last group.
export const GROUP_MS=1000;
export function nextStart(start,items){
  const delay=items.reduce((sum,[method,tx])=>sum+
    (method==='eth_call' && !Object.hasOwn(tx,'to') ? GROUP_MS : TENDERLY_ITEM_MS),0);
  return start+delay;
}
export async function waitUntil(due,ctx){
  for(let left=due-performance.now();left>0;left=due-performance.now()){
    ctx.time();
    await sleep(Math.ceil(left),undefined,{signal:ctx.signal});
  }
  ctx.time();
}
