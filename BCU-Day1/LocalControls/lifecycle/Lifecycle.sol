// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// Standalone single-batch research prototype derived from Day 1 ResearchCompute.
/// Every monetary balance is a simulated ledger entry, denominated in pence.
contract Lifecycle is ERC1155, ReentrancyGuard {
    uint public constant BASE = 101;
    uint public constant REWARD = 102;
    address public immutable issuer;
    address public immutable verifier;
    bytes32 public immutable schedule;
    uint public immutable tradeEnd;
    uint public immutable cancelEnd;
    uint public immutable bookEnd;
    uint public immutable deliveryEnd;
    uint public cumulative;
    uint public liveLimit;
    uint public validUntil;
    bytes32 public proof;
    bool public paused;
    struct Award { uint base; uint reward; bool claimed; }
    mapping(address => Award) public award;
    mapping(bytes32 => bool) public used;
    mapping(address => bool) public eligible;
    mapping(address => uint) public cash;
    mapping(address => mapping(uint => uint)) public locked;
    struct Lot { address seller; uint qty; uint price; bool open; }
    mapping(uint => Lot) public lots;
    uint public nextLot;
    struct Booking { address holder; uint token; uint qty; uint centre; uint state; uint confirmedAt; }
    // 1 confirmed, 2 cancelled, 3 delivered
    mapping(uint => Booking) public bookings;
    uint public nextBooking;
    mapping(bytes32 => bool) public metered;
    uint public escrow;
    uint public burned;
    uint[4] public capacity;
    uint[4] public bonds;
    uint[4] public reserved;
    uint[4] public delivered;
    uint[4] public paid;
    uint[4] public pendingRelease;
    event Evidence(bytes32 indexed digest,uint cap,uint expiry);
    event Issued(bytes32 indexed request,address indexed holder,uint base,uint reward);
    event Listed(uint indexed lot,address indexed seller,uint qty,uint price);
    event Withdrawn(uint indexed lot);
    event Settled(uint indexed lot,address indexed buyer,uint qty,uint amount);
    event Confirmed(uint indexed booking,address indexed holder,uint token,uint qty,uint centre);
    event Cancelled(uint indexed booking);
    event Fulfilled(uint indexed booking,bytes32 indexed meter,uint qty,uint payment);

    constructor(address n,address v,address[4] memory holders,bytes32 digest,
                uint[4] memory ends,uint buyerCash) ERC1155("") {
        require(n!=address(0) && v!=address(0) && n!=v && digest!=0,"config");
        require(block.timestamp<ends[0] && ends[0]<ends[1] && ends[1]<ends[2] && ends[2]<ends[3],"windows");
        issuer=n; verifier=v; schedule=digest;
        tradeEnd=ends[0]; cancelEnd=ends[1]; bookEnd=ends[2]; deliveryEnd=ends[3];
        uint[3] memory rewards=[uint(8),14,17];
        for(uint i;i<4;i++){
            address a=holders[i];
            require(a!=address(0) && a!=n && a!=v && !eligible[a],"holder");
            eligible[a]=true;
            if(i<3) award[a]=Award(12,rewards[i],false);
        }
        cash[holders[3]]=buyerCash;
    }
    function _now() internal view virtual returns(uint) { return block.timestamp; }
    // Freeze a single evidence version. A new batch cannot reset spent funds.
    function attest(uint[4] calldata hours_,uint[4] calldata margin,uint funds,bytes32 digest,uint expiry) external {
        require(msg.sender==verifier,"verifier");
        require(proof==0 && digest!=0 && expiry>_now() && expiry<=bookEnd,"attestation");
        uint total; uint largest;
        for(uint i;i<4;i++){
            require(hours_[i]<=25,"provider cap");
            uint q=hours_[i]<margin[i]/200 ? hours_[i] : margin[i]/200;
            capacity[i]=q; bonds[i]=margin[i]; total+=q;
            if(q>largest) largest=q;
        }
        uint cap=total-largest;
        liveLimit=cap<funds/400 ? cap : funds/400;
        proof=digest; validUntil=expiry; escrow=funds;
        emit Evidence(digest,liveLimit,expiry);
    }
    function setPaused(bool p) external { require(msg.sender==issuer,"issuer"); paused=p; }
    function issue(address who,uint base,uint reward,bytes32 req,bytes32 awardsHash,
                   bytes32 proofHash,uint version,uint deadline) external nonReentrant {
        require(msg.sender==issuer,"issuer");
        require(!paused && _now()<deadline && _now()<bookEnd && _now()<validUntil,"expired or paused");
        require(version==1 && proofHash==proof && proof!=0 && awardsHash==schedule,"evidence");
        Award storage a=award[who];
        require(a.base>0 && a.base==base && a.reward==reward,"award split");
        require(!a.claimed && !used[req] && req!=0,"duplicate");
        uint next=cumulative+base+reward;
        require(next<=75 && next<=liveLimit,"capacity");
        a.claimed=true; used[req]=true; cumulative=next;
        _mint(who,BASE,base,""); _mint(who,REWARD,reward,"");
        emit Issued(req,who,base,reward);
    }
    // Neither owners nor operators may bypass fixed-lot settlement.
    function safeTransferFrom(address,address,uint,uint,bytes memory) public pure override { revert("market only"); }
    function safeBatchTransferFrom(address,address,uint[] memory,uint[] memory,bytes memory) public pure override { revert("market only"); }
    function free(address owner,uint token) public view returns(uint) {
        return balanceOf(owner,token)-locked[owner][token];
    }
    function list(uint token,uint qty,uint price) external nonReentrant returns(uint lot) {
        require(!paused && _now()<tradeEnd,"trade closed");
        require(eligible[msg.sender],"ineligible");
        require(token==REWARD,"reward only");
        require(qty>0 && price>0 && price<=type(uint).max/qty,"terms");
        require(free(msg.sender,token)>=qty,"unavailable");
        locked[msg.sender][token]+=qty;
        lot=++nextLot; lots[lot]=Lot(msg.sender,qty,price,true);
        emit Listed(lot,msg.sender,qty,price);
    }
    function withdraw(uint lot) external nonReentrant {
        Lot storage l=lots[lot];
        require(l.open,"lot closed");
        require(l.seller==msg.sender || _now()>=tradeEnd,"seller");
        l.open=false; locked[l.seller][REWARD]-=l.qty;
        emit Withdrawn(lot);
    }
    function buy(uint lot,uint amount) external nonReentrant {
        Lot storage l=lots[lot];
        require(!paused && _now()<tradeEnd,"trade closed");
        require(l.open,"lot closed");
        require(eligible[msg.sender] && eligible[l.seller] && msg.sender!=l.seller,"ineligible");
        require(amount==l.qty*l.price,"price");
        require(cash[msg.sender]>=amount,"cash");
        l.open=false; locked[l.seller][REWARD]-=l.qty;
        cash[msg.sender]-=amount; cash[l.seller]+=amount;
        _safeTransferFrom(l.seller,msg.sender,REWARD,l.qty,"");
        emit Settled(lot,msg.sender,l.qty,amount);
    }
    function book(uint token,uint qty,uint centre) external nonReentrant returns(uint booking) {
        require(!paused && _now()<bookEnd,"booking closed");
        require(eligible[msg.sender],"ineligible");
        require((token==BASE || token==REWARD) && qty>0 && centre<4,"booking terms");
        // A single booking requires consecutive hours, completed before the exclusive deadline.
        require(qty <= (deliveryEnd-bookEnd-1)/1 hours,"window too short");
        require(free(msg.sender,token)>=qty,"unavailable");
        require(reserved[centre]+delivered[centre]+qty<=capacity[centre],"centre full");
        locked[msg.sender][token]+=qty; reserved[centre]+=qty;
        booking=++nextBooking;
        bookings[booking]=Booking(msg.sender,token,qty,centre,1,_now());
        emit Confirmed(booking,msg.sender,token,qty,centre);
    }
    function cancel(uint booking) external nonReentrant {
        Booking storage b=bookings[booking];
        require(b.state==1,"inactive");
        require(msg.sender==b.holder,"holder");
        require(_now()<cancelEnd,"cancel closed");
        b.state=2; locked[b.holder][b.token]-=b.qty; reserved[b.centre]-=b.qty;
        emit Cancelled(booking);
    }
    // The independent verifier confirms the exact booked quantity and unique synthetic meter record.
    function deliver(uint booking,uint centre,uint qty,bytes32 meter) external nonReentrant {
        require(msg.sender==verifier,"verifier");
        Booking storage b=bookings[booking];
        require(b.state==1,"inactive");
        require(_now()<deliveryEnd,"delivery closed");
        require(centre==b.centre && qty==b.qty,"delivery mismatch");
        require(meter!=0 && !metered[meter],"meter");
        // The service period starts at booking close in this batch.
        uint start = b.confirmedAt > bookEnd ? b.confirmedAt : bookEnd;
        require(_now()>=start+qty*1 hours,"too early");
        metered[meter]=true; b.state=3;
        reserved[centre]-=qty; delivered[centre]+=qty;
        locked[b.holder][b.token]-=qty; burned+=qty;
        escrow-=400*qty; paid[centre]+=400*qty; pendingRelease[centre]+=200*qty;
        _burn(b.holder,b.token,qty);
        emit Fulfilled(booking,meter,qty,400*qty);
    }
}
