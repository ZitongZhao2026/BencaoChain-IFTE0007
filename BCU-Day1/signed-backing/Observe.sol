// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
/// Constructor-only reader used in eth_call. The caller checks a nonempty, fixed-length answer.
contract Observe {
 constructor(address gate,address token,address adapter,bytes32 adapterHash,bytes32 gateHash,bytes32 tokenHash,bytes[] memory calls){
  require(adapter.codehash==adapterHash && gate.codehash==gateHash && token.codehash==tokenHash && calls.length==93,"code or schema");
  bytes memory out=new bytes(101*32);
  uint cursor;
  for(uint i;i<calls.length;++i){
   (bool ok,bytes memory answer)=(i<71?token:gate).staticcall(calls[i]);
   uint width=(i>=19 && i<71 && (i-19)%13==1)?96:32;
   require(ok && answer.length==width,"observation");
   for(uint j;j<width;j+=32){
    assembly ("memory-safe"){mstore(add(add(out,32),cursor),mload(add(add(answer,32),j)))}
    cursor+=32;
   }
  }
  require(cursor==out.length);
  assembly ("memory-safe"){return(add(out,32),mload(out))}
 }
}
