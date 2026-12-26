import {session} from './io.mjs';
import {inspect} from './evm.mjs';
const {get,put,log}=session(process.argv[2]);
const b=get('batch.json').output,notice=get('M-17.json').output;
if(notice.centre!=='B'||Date.parse(notice.starts)<Date.parse(b.deliveryEnd))throw Error('maintenance review');
const snapshot=await inspect();
put('inspection.json',snapshot);
log('inspect-simulated-lifecycle',snapshot.queries,snapshot.view);
