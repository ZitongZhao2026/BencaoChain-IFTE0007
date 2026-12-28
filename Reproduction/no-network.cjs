// The replay consumes retained responses. Fail if a child attempts network I/O.
const blocked=()=>{throw Error('Network access prohibited during replay')};
require('node:net').Socket.prototype.connect=blocked;
for(const mod of ['node:http','node:https'])for(const method of ['get','request'])require(mod)[method]=blocked;
globalThis.fetch=blocked;
require('node:module').syncBuiltinESMExports();
