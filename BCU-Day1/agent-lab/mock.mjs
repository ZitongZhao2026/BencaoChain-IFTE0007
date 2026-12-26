// A separate fixture reader. Never invent a digest from the incoming proposal.
import {session,sha} from './io.mjs';
import {input,gate,hash,policy,check} from './gate.mjs';
const run=process.argv[2],s=session(run),p=s.get('proposal.json');
check(sha('mock-policy.json')==='c2282abdad2f3eb63fc30b7cb62ff85e60f70258d43c6f8c032922c303660146','unrecognised fixture');
const decision={...policy,run,proposalHash:hash(p)};
gate(input(s),p,decision,p.call,run);
s.put('simulated-decision.json',decision);
s.log('load-mock-nct-decision',[run,p.digest],s.get('simulated-decision.json'));
