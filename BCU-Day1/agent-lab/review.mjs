import {session} from './io.mjs';
import {input,review} from './gate.mjs';
const [run,holder,b,r]=process.argv.slice(2);
const s=session(run),ctx=input(s);
let result;
try{result=review(ctx,holder,Number(b),Number(r));}
catch(e){
  const denial={status:'STOP',reason:e.message,proposalCreated:false};
  s.put('denial.json',denial);s.log('review-issuance',[holder,b,r],denial);process.exitCode=2;
}
if(result){
  s.put('proposal.json',result);
  s.log('review-issuance',[holder,b,r],{status:'UNSIGNED_SIMULATION_PROPOSAL',...result});
}
