import {id,ZeroHash} from 'ethers';
import {batch as b,sec,actors as a,token,schedule,proof,ends,intent,target} from './lab.mjs';
const [trade,cancel,book,end]=ends;
const at=sec(b.clock),expiry=sec(b.proofEnd);
const request=id(b.batch+'/Alice/01'), meter=id(b.batch+'/meter/A/001');
const issue=[a.Alice,12,8,request,schedule,proof,1,expiry];
const att=[b.hours,b.bonds,b.escrow,proof,expiry];
const encode=(name,args)=>token.encodeFunctionData(name,args);
function step(label,who,fn,args,outcome={},opts={}){
  const data=encode(fn,args);
  return {label,who,fn,data,at,fixture:intent(who,data),expected:typeof outcome==='string'?outcome:'OK',
    changes:typeof outcome==='string'?{}:outcome,...opts};
}
const backing={limit:75,escrow:30000};
for(const p of b.centres) Object.assign(backing,{[p+'.capacity']:25,[p+'.bond']:5000});
const verify=step('Register synthetic backing','Verifier','attest',att,backing);
const mint=step('Simulate Alice allocation','NCT','issue',issue,
  {'Alice.Base':12,'Alice.Reward':8,'Alice.claimed':1,cumulative:20});
const offer=step('List five Rewards at 550p each','Alice','list',[102,5,550],
  {lots:1,lot1Open:1,'Alice.lockedReward':5});
const settle=step('Exchange five Rewards for 2750p','Bob','buy',[1,2750],
  {lot1Open:0,'Alice.lockedReward':0,'Alice.Reward':3,'Alice.cash':2750,'Bob.Reward':5,'Bob.cash':7250});
const reserve=step('Confirm five hours at A','Bob','book',[102,5,0],
  {bookings:1,booking1State:1,'Bob.lockedReward':5,'A.reserved':5});
const release=step('Free cancellation and unlock','Bob','cancel',[1],
  {booking1State:2,'Bob.lockedReward':0,'A.reserved':0},{at:cancel-1});
const rebook=step('Rebook before booking closes','Bob','book',[102,5,0],
  {bookings:2,booking2State:1,'Bob.lockedReward':5,'A.reserved':5},{at:book-1});
const delivered={'A.reserved':0,'A.delivered':5,'A.paid':2000,'A.pending':1000,
  'Bob.lockedReward':0,'Bob.Reward':0,burned:5,escrow:28000};
const finish=step('Verify after booking close and burn','Verifier','deliver',[2,0,5,meter],
  {...delivered,booking2State:3},{at:book+6*3600});
const pair=[verify,mint], listed=[...pair,offer], sold=[...listed,settle], held=[...sold,reserve];
const check=(name,init,tests)=>({name,steps:[...init.map(x=>({...x,setup:true})),...tests]});
export const cases=[check('Main',[],[...held,release,rebook,finish])];
