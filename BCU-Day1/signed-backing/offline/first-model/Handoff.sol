// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./Lifecycle.sol";
import "./Terms.sol";
import "./Backing.sol";

/// Sepolia only. A separate classroom batch. No arbitrary target, delegate call or asset withdrawal.
contract Handoff is Terms {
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
        a.register(until,sig);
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
    function ready() public view returns(bool) {
        Lifecycle t=token;
        require(block.chainid==11155111 && address(t).codehash==tokenCodeHash && t.issuer()==address(this)
            && t.verifier()==address(verifierProof) && t.schedule()==SCHEDULE,"identity");
        require(NCT.code.length==0 && address(verifierProof).codehash==adapterHash && verifierProof.checkRole() && address(verifierProof.asset())==address(t) && verifierProof.gate()==address(this) && ALICE.code.length==0,"role code");
        require(t.tradeEnd()==ISSUE_END && t.cancelEnd()==CANCEL_END && t.bookEnd()==BOOK_END
            && t.deliveryEnd()==DELIVERY_END && block.timestamp>=AS_OF && block.timestamp<ISSUE_END,"schedule");
        require(!t.paused() && t.proof()==PROOF && t.validUntil()==BOOK_END &&
            block.timestamp<t.validUntil() && !t.used(request),"proof or request");
        require(t.liveLimit()==75 && t.escrow()==30000 && t.cumulative()==0 && t.burned()==0
            && t.nextLot()==0 && t.nextBooking()==0 && t.BASE()==101 && t.REWARD()==102,"ledger");
        address[4] memory h=[ALICE,CHEN,DAVID,BOB];
        uint256[4] memory r=[uint256(8),14,17,0];
        for(uint256 i;i<4;i++){
            (uint256 x,uint256 y,bool claimed)=t.award(h[i]);
            require(t.eligible(h[i]) && !claimed && x==(i==3?0:12) && y==r[i]
                && t.cash(h[i])==(i==3?10000:0),"eligibility or award");
            require(t.balanceOf(h[i],101)==0 && t.balanceOf(h[i],102)==0
                && t.locked(h[i],101)==0 && t.locked(h[i],102)==0,"holder balances");
            require(t.capacity(i)==25 && t.bonds(i)==5000 && t.reserved(i)==0 && t.delivered(i)==0
                && t.paid(i)==0 && t.pendingRelease(i)==0,"provider backing");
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
        (,,bool claimed)=token.award(ALICE);
        require(claimed && token.used(request) && token.cumulative()==20 && token.liveLimit()==75
            && token.balanceOf(ALICE,101)==12 && token.balanceOf(ALICE,102)==8 && token.escrow()==30000,"issue reconciliation");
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
