// Single local authority, one permanent slot per chain/contract/request.
// The first create (including an empty file after a crash) is terminal.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const home=fileURLToPath(new URL('./store',import.meta.url));
const holdHash='db5a998b1b6bb62cae20222785e96a90e1cd18335577445155e1e72500824b25';
function requireSafe(ok){if(!ok)throw Error('unsafe store')}
export function slot({chainId,contract,request},labDir){
  const lab=chainId===31337;
  requireSafe(lab||chainId===11155111 && labDir===undefined);
  const dir=lab?labDir:home;
  requireSafe(typeof dir==='string' && fs.realpathSync(dir)===dir && (!lab||dir!==home));
  const s=fs.lstatSync(dir);
  requireSafe(s.isDirectory() && s.uid===process.getuid() && (s.mode&0o077)===0);
  const marker=path.join(dir,'hold.json');
  requireSafe(fs.lstatSync(marker).isFile());
  const raw=fs.readFileSync(marker),meta=JSON.parse(raw);
  requireSafe(lab||createHash('sha256').update(raw).digest('hex')===holdHash);
  requireSafe(meta.chainId===chainId && meta.contract===contract && meta.request===request &&
    meta.executionAuthorized===false && meta.state==='HELD_AFTER_CANCELLATION');
  // Exactly one request in this store. Neither fee, session nor approval ID is a key.
  return {dir,file:path.join(dir,'terminal.json')};
}
export function commit(scope,event,labDir){
  const {dir,file}=slot(scope,labDir);
  requireSafe(['REVOKED','RESERVED'].includes(event.state));
  let fd;
  try{fd=fs.openSync(file,'wx',0o600)}
  catch(e){
    if(e.code!=='EEXIST')throw e;
    let revoked=false;
    try{revoked=fs.lstatSync(file).isFile() && JSON.parse(fs.readFileSync(file)).state==='REVOKED'}catch{}
    throw Error(revoked?'revoked':'already attempted or uncertain');
  }
  try{
    fs.writeFileSync(fd,JSON.stringify({...scope,...event})+'\n');
    fs.fsyncSync(fd);
  }finally{fs.closeSync(fd)}
  const parent=fs.openSync(dir,'r');
  try{fs.fsyncSync(parent)}finally{fs.closeSync(parent)}
  // Never unlink or retry after errors, cancellation or an uncertain outcome.
}
