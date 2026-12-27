// Never included in a wallet handoff. Runtime is inert and cannot issue.
import fs from 'node:fs';
import solc from 'solc';
import assert from 'node:assert/strict';
import {AbiCoder,concat} from 'ethers';
import {config,compilation,creation} from './prepare.mjs';
const path=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
export function probe(s){
 const input=structuredClone(config);
 input.sources['CostProbe.sol']={content:path('offline/CostProbe.sol')};
 const out=JSON.parse(solc.compile(JSON.stringify(input),{import:n=>{assert(n.startsWith('@openzeppelin/contracts/')&&!n.includes('..'));return {contents:path('../node_modules/'+n)}}}));
 assert(!out.errors?.some(x=>x.severity==='error'),out.errors?.[0]?.formattedMessage);
 const size=compilation.gate.runtimeBytes;
 const data=concat(['0x'+out.contracts['CostProbe.sol'].CostProbe.evm.bytecode.object,AbiCoder.defaultAbiCoder().encode(['uint256','bytes32','uint256'],[s.until,s.digest,size])]);
 const padding=(creation.length-data.length)/2+192;assert(padding>=0);
 return {data:data+'ff'.repeat(padding),result:'0x'+'00'.repeat(size)};
}
