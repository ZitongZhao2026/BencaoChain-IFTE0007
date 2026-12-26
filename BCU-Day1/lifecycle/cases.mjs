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
const other=(who,reward,cumulative)=>step('Allocate '+who,'NCT','issue',
  [a[who],12,reward,id(b.batch+'/'+who),schedule,proof,1,expiry],
  {[who+'.Base']:12,[who+'.Reward']:reward,[who+'.claimed']:1,cumulative});
const baseBook=step('Reserve Base for research','Alice','book',[101,5,0],
  {bookings:1,booking1State:1,'Alice.lockedBase':5,'A.reserved':5});
const baseUse=step('Deliver Base without restoring allowance','Verifier','deliver',[1,0,5,meter],
  {...delivered,'Alice.Base':7,'Alice.lockedBase':0,booking1State:3},{at:at+18000});
export const cases=[
  check('Main',[],[...held,release,rebook,finish]),
  check('Authority',[verify],[
    step('Changed split under original mock intent','NCT','issue',[a.Alice,8,12,...issue.slice(3)],'mock intent',{fixture:mint.fixture}),
    step('Mock intent for another chain','NCT','issue',issue,'mock intent',{fixture:intent('NCT',mint.data,target,1)}),
    step('Mock intent for another contract','NCT','issue',issue,'mock intent',{fixture:intent('NCT',mint.data,a.Bob)}),
    step('Verifier attempts issue','Verifier','issue',issue,'issuer'),
    step('Wrong allocation despite matching sum','NCT','issue',[a.Alice,8,12,...issue.slice(3)],'award split'),
    step('Stale proof version','NCT','issue',[...issue.slice(0,6),2,expiry],'evidence'),
    step('Wrong proof digest','NCT','issue',[...issue.slice(0,5),ZeroHash,1,expiry],'evidence'),
    step('Empty request ID','NCT','issue',[...issue.slice(0,3),ZeroHash,...issue.slice(4)],'duplicate'),
    step('Do not reset batch backing','Verifier','attest',att,'attestation'),
    step('Issuance at deadline','NCT','issue',issue,'expired or paused',{at:expiry})
  ]),
  check('Transfer',pair,[
    step('List Base','Alice','list',[101,5,550],'reward only'),
    step('Ineligible seller','Outsider','list',[102,1,550],'ineligible'),
    step('Zero price','Alice','list',[102,5,0],'terms'),
    step('List above balance','Alice','list',[102,9,550],'unavailable'),
    step('Direct Reward transfer','Alice','safeTransferFrom',[a.Alice,a.Bob,102,1,'0x'],'market only'),
    step('Direct mixed batch','Alice','safeBatchTransferFrom',[a.Alice,a.Bob,[101,102],[1,1],'0x'],'market only'),
    step('Direct Base transfer','Alice','safeTransferFrom',[a.Alice,a.Bob,101,1,'0x'],'market only'),
    offer,
    step('Re-list locked units','Alice','list',[102,4,550],'unavailable'),
    step('Book sale-locked units','Alice','book',[102,4,0],'unavailable')
  ]),
  check('Atomicity',listed,[
    step('Unregistered buyer','Outsider','buy',[1,2750],'ineligible'),
    step('Self-dealing','Alice','buy',[1,2750],'ineligible'),
    step('Eligible buyer lacks funds','Chen','buy',[1,2750],'cash'),
    step('One penny short','Bob','buy',[1,2749],'price'),
    step('One penny over','Bob','buy',[1,2751],'price'),
    step('Receiver refuses after cash debit','Bob','buy',[1,2750],'receiver refuses',{refuse:true}),
    settle,
    step('Settle same lot twice','Bob','buy',[1,2750],'lot closed')
  ]),
  check('Expiry',listed,[
    step('Buyer cannot withdraw live quote','Bob','withdraw',[1],'seller'),
    step('Buy at trading cutoff','Bob','buy',[1,2750],'trade closed',{at:trade}),
    step('Expire unsold lot and free units','Bob','withdraw',[1],{lot1Open:0,'Alice.lockedReward':0},{at:trade}),
    step('List after trading closes','Alice','list',[102,1,550],'trade closed',{at:trade+1}),
    step('Use released quantity for booking','Alice','book',[102,8,0],
      {bookings:1,booking1State:1,'Alice.lockedReward':8,'A.reserved':8},{at:trade+2}),
    step('Cancel at exact cutoff','Alice','cancel',[1],'cancel closed',{at:cancel}),
    step('New booking at cutoff','Alice','book',[101,1,0],'booking closed',{at:book}),
    step('Late delivery at cutoff','Verifier','deliver',[1,0,8,meter],'delivery closed',{at:end})
  ]),
  check('Reservation',held,[
    step('Book twice','Bob','book',[102,1,1],'unavailable'),
    step('Sell reserved units','Bob','list',[102,1,550],'unavailable'),
    step('Cancel another holder booking','Alice','cancel',[1],'holder'),
    step('Zero-hour booking','Bob','book',[102,0,0],'booking terms'),
    step('Unknown centre','Alice','book',[101,1,4],'booking terms'),
    release,
    step('Cancel twice','Bob','cancel',[1],'inactive',{at:cancel-1}),
    step('Deliver cancelled order','Verifier','deliver',[1,0,5,meter],'inactive',{at:cancel}),
    rebook,finish
  ]),
  check('Delivery',held,[
    step('Holder self-certifies','Bob','deliver',[1,0,5,meter],'verifier'),
    step('Wrong centre','Verifier','deliver',[1,1,5,meter],'delivery mismatch'),
    step('Wrong hours','Verifier','deliver',[1,0,4,meter],'delivery mismatch'),
    step('No meter reference','Verifier','deliver',[1,0,5,ZeroHash],'meter'),
    step('Five hours have not elapsed','Verifier','deliver',[1,0,5,meter],'too early',{at:at+17999}),
    step('Deliver original booking','Verifier','deliver',[1,0,5,meter],{...delivered,booking1State:3},{at:at+18000}),
    step('Burn twice','Verifier','deliver',[1,0,5,id('fresh')],'inactive',{at:at+18000}),
    step('Reserve second service','Alice','book',[101,1,0],
      {bookings:2,booking2State:1,'Alice.lockedBase':1,'A.reserved':1},{at:at+18000}),
    step('Reuse meter for different booking','Verifier','deliver',[2,0,1,meter],'meter',{at:at+21600})
  ]),
  check('Supply',pair,[
    other('Chen',14,46),other('David',17,75),baseBook,baseUse,
    step('Reissue burned capacity under new ID','NCT','issue',[...issue.slice(0,3),id('again'),...issue.slice(4)],'duplicate',{at:at+18000}),
    step('Replay original issue','NCT','issue',issue,'duplicate',{at:at+18000}),
    step('Reserve 17 additional hours at A','David','book',[102,17,0],
      {bookings:2,booking2State:1,'David.lockedReward':17,'A.reserved':17},{at:at+18000}),
    step('Exceed A capacity including past delivery','Chen','book',[101,4,0],'centre full',{at:at+18000})
  ]),
  check('Backing',[],[
    step('Issuer cannot certify','NCT','attest',att,'verifier'),
    step('Low escrow supports only 45','Verifier','attest',[b.hours,b.bonds,18000,proof,expiry],{...backing,limit:45,escrow:18000}),
    mint,baseBook,
    {...baseUse,changes:{...baseUse.changes,escrow:16000}},
    step('46 cumulative exceeds 45 even with 5 burned','NCT','issue',
      [a.Chen,12,14,id('chen'),schedule,proof,1,expiry],'capacity',{at:at+18000})
  ]),
  check('Bond',[],[
    step('A bond covers only 19 whole hours','Verifier','attest',[b.hours,[3999,5000,5000,5000],30000,proof,expiry],
      {...backing,limit:69,'A.capacity':19,'A.bond':3999}),
    mint,other('Chen',14,46),
    step('Refuse awards above bond-backed cap','NCT','issue',[a.David,12,17,id('david'),schedule,proof,1,expiry],'capacity')
  ]),
  check('Pause',listed,[
    step('Verifier cannot pause','Verifier','setPaused',[true],'issuer'),
    step('NCT pauses','NCT','setPaused',[true],{paused:1}),
    step('Buy while paused','Bob','buy',[1,2750],'trade closed'),
    step('Book while paused','Alice','book',[101,1,0],'booking closed'),
    step('Withdraw own lot during pause','Alice','withdraw',[1],{lot1Open:0,'Alice.lockedReward':0}),
    step('Resume','NCT','setPaused',[false],{paused:0}),
    step('Use unlocked balance','Alice','book',[102,8,1],{bookings:1,booking1State:1,'Alice.lockedReward':8,'B.reserved':8})
  ])
];
