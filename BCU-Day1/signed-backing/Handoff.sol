// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./Lifecycle.sol";
import "./Terms.sol";
import "./Backing.sol";

/// Sepolia only. A separate classroom batch. No arbitrary target, delegate call or asset withdrawal.
abstract contract ProofDigest is Terms {
    bytes32 private constant BACKING = keccak256("RegisterBacking(bytes32 batch,address gate,address token,address operator,bytes32 schedule,bytes32 proof,uint256 version,uint256 hoursPerCentre,uint256 bondPencePerCentre,uint256 escrowPence,uint256 cap,uint256 expiry,uint256 submitBefore)");
    function _hashTypedDataV4(address adapter,bytes32 h) private view returns(bytes32) {
        bytes32 domain=keccak256(abi.encode(
          keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
          keccak256("BCU synthetic evidence only"),keccak256("1"),block.chainid,adapter));
        return MessageHashUtils.toTypedDataHash(domain,h);
    }
    function digest(address adapter,address token,uint256 until) internal view returns(bytes32) {
        bytes memory scope=abi.encode(BACKING,BATCH,address(this),token,NCT,SCHEDULE,PROOF);
        bytes memory terms=abi.encode(uint256(1),uint256(25),uint256(5000),uint256(30000),uint256(75),BOOK_END,until);
        return _hashTypedDataV4(adapter,keccak256(bytes.concat(scope,terms)));
    }
}
contract Handoff is ProofDigest {
    uint256 public constant APPROVAL_TTL = 30 minutes;
    uint256 public constant REVIEW_TTL = 15 minutes;
    Lifecycle public immutable token;
    bytes32 public immutable request;
    bytes32 public immutable intent;
    bytes32 public immutable tokenCodeHash;
    enum Phase { Pending, Approved, Used, Revoked }
    Phase public phase;
    uint256 public approvalBlock;
    uint256 public approvedAt;
    uint256 public expires;
    bytes32 public approvalEvidence;
    event HumanApproval(bytes32 indexed intent,bytes32 indexed request,bytes32 indexed evidence,
        address operator,address recipient,uint256 base,uint256 reward,uint256 approvedAt,uint256 expires);
    event Completed(bytes32 indexed intent,bytes32 indexed request,bytes32 indexed approvalHash,bytes32 evidence);
    event Revoked(bytes32 indexed intent);

    modifier human() {
        require(block.chainid==11155111 && msg.sender==NCT && NCT.code.length==0,"NCT on Sepolia only");
        _;
    }
    Backing public immutable verifierProof;
    bytes32 public immutable adapterHash;
    constructor(uint256 until,bytes memory sig) human {
        require(ALICE.code.length==0,"recipient code");
        require(block.timestamp>=AS_OF && block.timestamp+APPROVAL_TTL<=ISSUE_END,"batch closed");
        feeCheck();
        address[4] memory holders=[ALICE,CHEN,DAVID,BOB];
        Backing a=new Backing();
        verifierProof=a;
        adapterHash=address(a).codehash;
        Lifecycle t=new Lifecycle(address(this),address(a),holders,SCHEDULE,
            [ISSUE_END,CANCEL_END,BOOK_END,DELIVERY_END],10000);
        token=t;
        require(address(a.asset())==address(t),"predicted token");
        require(until<=ISSUE_END && block.timestamp<until && until<=block.timestamp+24 hours,"registration scope");
        require(sig.length==65,"missing or unsupported signature");
        bytes32 h=digest(address(a),address(t),until);
        require(ECDSA.recover(h,sig)==VERIFIER,"wrong key");
        a.register();
        require(t.liveLimit()==75 && t.proof()==PROOF,"backing");
        tokenCodeHash=address(t).codehash;
        request=keccak256(abi.encode(BATCH,block.chainid,address(this),address(t),ALICE,uint256(101),uint256(12),uint256(102),uint256(8)));
        intent=keccak256(abi.encode(block.chainid,address(this),NCT,address(t),uint256(0),
            keccak256(abi.encodeCall(Lifecycle.issue,(ALICE,12,8,request,SCHEDULE,PROOF,1,ISSUE_END))),
            tokenCodeHash,PRICE_LIMIT,PRIORITY_LIMIT,EXECUTE_GAS));
    }
    // Test funds only. The EVM exposes effective price, not the wallet's declared fee caps.
    function feeCheck() private view {
        require(tx.gasprice<=PRICE_LIMIT && tx.gasprice<=block.basefee+PRIORITY_LIMIT,"effective fee");
    }
    function word(address target, bytes4 selector,uint a,uint b) private view returns(uint result) {
        // All single-word getters below have 0, 1 or 2 static arguments. Solidity ignores trailing zero words.
        assembly ("memory-safe") {
            let p:=mload(0x40)
            mstore(p,selector)
            mstore(add(p,4),a)
            mstore(add(p,36),b)
            if iszero(staticcall(gas(),target,p,68,p,32)) {revert(0,0)}
            if iszero(eq(returndatasize(),32)) {revert(0,0)}
            result:=mload(p)
        }
    }
    function ready() public view returns(bool) {
        Lifecycle t=token;
        require(block.chainid==11155111 && address(t).codehash==tokenCodeHash && address(uint160(word(address(t),bytes4(keccak256("issuer()")),0,0)))==address(this)
            && address(uint160(word(address(t),bytes4(keccak256("verifier()")),0,0)))==address(verifierProof) && bytes32(word(address(t),bytes4(keccak256("schedule()")),0,0))==SCHEDULE,"identity");
        require(NCT.code.length==0 && address(verifierProof).codehash==adapterHash && verifierProof.checkRole() && address(verifierProof.asset())==address(t) && verifierProof.gate()==address(this) && ALICE.code.length==0,"role code");
        require(word(address(t),bytes4(keccak256("tradeEnd()")),0,0)==ISSUE_END
                && word(address(t),bytes4(keccak256("cancelEnd()")),0,0)==CANCEL_END
                && word(address(t),bytes4(keccak256("bookEnd()")),0,0)==BOOK_END
           
                && word(address(t),bytes4(keccak256("deliveryEnd()")),0,0)==DELIVERY_END && block.timestamp>=AS_OF && block.timestamp<ISSUE_END,"schedule");
        require(!(word(address(t),bytes4(keccak256("paused()")),0,0)==1) && bytes32(word(address(t),bytes4(keccak256("proof()")),0,0))==PROOF
                && word(address(t),bytes4(keccak256("validUntil()")),0,0)==BOOK_END &&
            block.timestamp<word(address(t),bytes4(keccak256("validUntil()")),0,0) && !(word(address(t),bytes4(keccak256("used(bytes32)")),uint(request),0)==1),"proof or request");
        require(word(address(t),bytes4(keccak256("liveLimit()")),0,0)==75
                && word(address(t),bytes4(keccak256("escrow()")),0,0)==30000
                && word(address(t),bytes4(keccak256("cumulative()")),0,0)==0
                && word(address(t),bytes4(keccak256("burned()")),0,0)==0
           
                && word(address(t),bytes4(keccak256("nextLot()")),0,0)==0
                && word(address(t),bytes4(keccak256("nextBooking()")),0,0)==0
                && word(address(t),bytes4(keccak256("BASE()")),0,0)==101
                && word(address(t),bytes4(keccak256("REWARD()")),0,0)==102,"ledger");
        address[4] memory h=[ALICE,CHEN,DAVID,BOB];
        uint256[4] memory r=[uint256(8),14,17,0];
        for(uint256 i;i<4;i++){
            uint who=uint160(h[i]);
            (uint256 x,uint256 y,bool claimed)=t.award(h[i]);
            require((word(address(t),bytes4(keccak256("eligible(address)")),who,0)==1) && !claimed && x==(i==3?0:12) && y==r[i]
               
                && word(address(t),bytes4(keccak256("cash(address)")),who,0)==(i==3?10000:0),"eligibility or award");
            require(word(address(t),bytes4(keccak256("balanceOf(address,uint256)")),who,101)==0
                && word(address(t),bytes4(keccak256("balanceOf(address,uint256)")),who,102)==0
               
                && word(address(t),bytes4(keccak256("locked(address,uint256)")),who,101)==0
                && word(address(t),bytes4(keccak256("locked(address,uint256)")),who,102)==0,"holder balances");
            require(word(address(t),bytes4(keccak256("capacity(uint256)")),i,0)==25
                && word(address(t),bytes4(keccak256("bonds(uint256)")),i,0)==5000
                && word(address(t),bytes4(keccak256("reserved(uint256)")),i,0)==0
                && word(address(t),bytes4(keccak256("delivered(uint256)")),i,0)==0
               
                && word(address(t),bytes4(keccak256("paid(uint256)")),i,0)==0
                && word(address(t),bytes4(keccak256("pendingRelease(uint256)")),i,0)==0,"provider backing");
        }
        return true;
    }
    // An immutable review hash binds the observed block and an absolute expiry.
    // The previous block is not a state snapshot. Re-read the full critical state at inclusion.
    function checkReview(bytes32 exact,bytes32 evidence,uint256 ancestor,bytes32 anchor,uint256 until) private view {
        require(exact==intent && evidence!=bytes32(0),"wrong intent or missing review");
        require(ancestor<block.number && block.number-ancestor<=96 && anchor!=bytes32(0)
            && blockhash(ancestor)==anchor,"stale or reorganised");
        require(block.timestamp<until && until<=ISSUE_END && until<=block.timestamp+REVIEW_TTL,"invalid review time");
        require(evidence==keccak256(abi.encode(intent,PROOF,request,phase,approvalEvidence,ancestor,anchor,until)),
            "review binding");
        feeCheck();
        ready();
    }
    function approveAlice(bytes32 exact,bytes32 evidence,uint256 ancestor,bytes32 anchor,uint256 until) external human {
        require(phase==Phase.Pending,"closed");
        checkReview(exact,evidence,ancestor,anchor,until);
        require(block.timestamp+APPROVAL_TTL<=ISSUE_END,"insufficient approval window");
        phase=Phase.Approved;
        approvalEvidence=evidence;
        approvalBlock=block.number;
        approvedAt=block.timestamp;
        expires=block.timestamp+APPROVAL_TTL;
        emit HumanApproval(intent,request,evidence,NCT,ALICE,12,8,approvedAt,expires);
    }
    function revoke() external human {
        require(phase==Phase.Pending || phase==Phase.Approved,"closed");
        phase=Phase.Revoked;
        emit Revoked(intent);
    }
    function checkExecution(bytes32 exact,bytes32 approvedBlockHash,bytes32 evidence,
        uint256 ancestor,bytes32 anchor,uint256 until) public view human returns(bool) {
        require(phase==Phase.Approved && approvalBlock<block.number && approvedAt<block.timestamp
            && block.timestamp<expires && until<=expires,"no earlier live approval");
        require(approvedBlockHash!=bytes32(0) && approvedBlockHash==blockhash(approvalBlock)
            && ancestor>=approvalBlock && evidence!=approvalEvidence,"wrong approval or stale evidence");
        checkReview(exact,evidence,ancestor,anchor,until);
        return true;
    }
    function executeAlice(bytes32 exact,bytes32 approvedBlockHash,bytes32 evidence,
        uint256 ancestor,bytes32 anchor,uint256 until) external human {
        checkExecution(exact,approvedBlockHash,evidence,ancestor,anchor,until);
        phase=Phase.Used;
        token.issue(ALICE,12,8,request,SCHEDULE,PROOF,1,ISSUE_END);
        Lifecycle t=token;
        (,,bool claimed)=t.award(ALICE);
        uint who=uint160(ALICE);
        require(claimed && word(address(t),bytes4(keccak256("used(bytes32)")),uint(request),0)==1
            && word(address(t),bytes4(keccak256("cumulative()")),0,0)==20
            && word(address(t),bytes4(keccak256("liveLimit()")),0,0)==75
            && word(address(t),bytes4(keccak256("balanceOf(address,uint256)")),who,101)==12
            && word(address(t),bytes4(keccak256("balanceOf(address,uint256)")),who,102)==8
            && word(address(t),bytes4(keccak256("escrow()")),0,0)==30000,"issue reconciliation");
        emit Completed(intent,request,approvedBlockHash,evidence);
    }
    // Preserve the issuer's emergency suspension capability. Closed approval cannot be restored.
    function pauseBatch() external human {
        if(phase==Phase.Pending || phase==Phase.Approved){
            phase=Phase.Revoked;
            emit Revoked(intent);
        }
        token.setPaused(true);
    }
}
