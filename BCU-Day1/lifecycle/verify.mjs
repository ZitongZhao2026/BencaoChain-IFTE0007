// Read-only replay comparison. No compiler, RPC, wallet, or signing APIs.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {AbiCoder} from 'ethers';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const abi=AbiCoder.defaultAbiCoder();
const read=f=>JSON.parse(fs.readFileSync(f));
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const ids=process.argv.slice(2).length?process.argv.slice(2):fs.readdirSync('runs').filter(s=>/^[0-9TZ-]+$/.test(s)).sort().slice(-2);
assert(ids.length===2 && ids[0]!==ids[1]);
const runs=ids.map(id=>{
  assert.match(id,/^[0-9TZ-]+$/);
  const dir='runs/'+id+'/';
  for(const file of ['matrix.md','results.json'])assert.equal(hash(dir+file),read(dir+'checksums.json')[file]);
  const r=read(dir+'results.json');
  for(const [file,h] of Object.entries(r.sourceSHA256))assert.equal(hash(file),h,file);
  for(const [name,v] of Object.entries(r.dependencies))assert.equal(read('../node_modules/'+name+'/package.json').version,v);
  assert.deepEqual(r.before,r.after);
  assert.equal(r.before.transactions,0);
  assert.equal(r.before.height,0);
  assert.deepEqual(Object.keys(r.methods).sort(),['eth_call','eth_chainId','eth_getBlockByNumber','eth_getCode','eth_getTransactionCount']);
  assert.equal(r.methods.eth_call,r.scenarios.length);
  let positives=0,denials=0,setup=0;
  for(const test of r.scenarios){
    const [runner,issuer,token,start,steps]=abi.decode(['address','address','address','bytes','tuple(bool,bytes,bytes)[]'],test.raw);
    assert.equal(issuer,r.simulatedAddresses.actors.NCT);
    assert.equal(token,r.simulatedAddresses.target);
    assert.notEqual(runner,token);
    assert.equal(steps.length,test.steps.length);
    let previous=start;
    const decode=hex=>{
      const bytes=Buffer.from(hex.slice(2),'hex');
      assert.equal(bytes.length,116);
      return Array.from({length:58},(_,i)=>bytes.readUInt16BE(2*i));
    };
    const state={...test.initial};
    assert.deepEqual(decode(start),Object.values(state));
    for(const [i,s] of test.steps.entries()){
      const [success,data,packed]=steps[i];
      assert.equal(data,s.returnData);
      if(!success){
        assert.equal(packed,previous,s.key);
        assert.equal(data.slice(0,10),'0x08c379a0');
        assert.equal(abi.decode(['string'],'0x'+data.slice(10))[0],s.expected);
      } else assert.equal(s.expected,'OK');
      assert.equal(s.actual,s.expected);
      Object.assign(state,s.changes);
      assert.deepEqual(s.state,state);
      assert.deepEqual(decode(packed),Object.values(state));
      if(s.setup)setup++;else if(success)positives++;else denials++;
      previous=packed;
    }
  }
  assert.deepEqual([positives,denials,setup],[33,55,24]);
  for(const [label,want,got] of r.mainLedger)assert.equal(got,want,label);
  for(const c of r.defaultBranch.checks)assert.deepEqual(c.actual,c.expected,c.name);
  const {createdUTC,...content}=r;
  return content;
});
assert.deepEqual(runs[0],runs[1]);
const matrixSHA256=hash('runs/'+ids[0]+'/matrix.md');
assert.equal(matrixSHA256,hash('runs/'+ids[1]+'/matrix.md'));
const out={runs:ids,matrixSHA256,rawReturnsMatched:runs[0].scenarios.length,
  decodedSnapshots:runs[0].scenarios.reduce((n,x)=>n+x.steps.length,0),sameResultExceptTimestamp:true,
  noPersistentChange:true,totals:runs[0].totals};
if(fs.existsSync('prior-sha256.json') && fs.existsSync('../../PROJECT_PROGRESS.md')){
  const originals=read('prior-sha256.json');
  let count=0;
  for(const [file,h] of Object.entries(originals)){
    if(file==='PROJECT_PROGRESS.md')continue;
    assert.equal(hash('../../'+file),h,file);
    count++;
  }
  out.originalsUnchangedExceptProgress=count;
  out.wordSHA256=originals['正式报告.docx'];
}
console.log(JSON.stringify(out,null,2));
