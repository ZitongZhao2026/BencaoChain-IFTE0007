// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./Handoff.sol";
import "./Backing.sol";
// Gas model for eth_estimateGas/eth_call only. No approval, no registered collateral,
// no issuer runtime. Reserves storage and code bytes instead of accepting a dummy proof.
contract CostProbe is ProofDigest {
    constructor(uint256 until,bytes32 expected,uint256 size) {
        require(msg.sender==NCT && block.chainid==11155111 && NCT.code.length==0 && ALICE.code.length==0);
        Backing a=new Backing();
        Lifecycle t=new Lifecycle(address(this),address(a),[ALICE,CHEN,DAVID,BOB],SCHEDULE,
            [ISSUE_END,CANCEL_END,BOOK_END,DELIVERY_END],10000);
        require(address(a.asset())==address(t) && digest(address(a),address(t),until)==expected && a.checkRole());
        require(t.proof()==bytes32(0) && t.cumulative()==0);
        // Model the 12 nonzero attestation slots with four additional slots for margin.
        for(uint i=1;i<=16;i++){assembly {sstore(i,i)}}
        require(size<=24576);
        bytes memory inert=new bytes(size);
        assembly ("memory-safe") {return(add(inert,32),size)}
    }
}
