// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "Lifecycle.sol";

/// Closed local counterfactual. Simulated callers cannot establish human consent.
contract IntegratedLab {
    Lifecycle public immutable token;
    address public immutable reviewer;
    address public immutable operator;
    bytes32 public immutable evidence;
    uint public immutable expires;
    mapping(bytes32 => uint) public approvedAt;
    mapping(bytes32 => bool) public spent;
    event TestApproval(bytes32 indexed callId, address indexed reviewer, bytes data);
    event TestExecution(bytes32 indexed callId, uint cumulative);

    constructor(address r,address v,address[4] memory holders,bytes32 allocation,bytes32 digest) {
        require(block.chainid == 31337 && r!=address(0) && r!=msg.sender && v!=r && v!=msg.sender);
        reviewer=r; operator=msg.sender; evidence=digest; expires=block.timestamp+900;
        uint t=block.timestamp;
        token=new Lifecycle(address(this),v,holders,allocation,[t+1 days,t+2 days,t+4 days,t+6 days],10000);
        require(token.deliveryEnd()-token.bookEnd()>25 hours,"centre cannot finish");
    }
    function proposal(address holder) public view returns(bytes32 key,bytes memory data) {
        (uint b,uint w,)=token.award(holder);
        require(b==12 && w>0,"allocation");
        bytes32 req=keccak256(abi.encode(block.chainid,address(this),address(token),holder,b,w,evidence,expires));
        data=abi.encodeCall(Lifecycle.issue,(holder,b,w,req,token.schedule(),evidence,1,expires));
        key=keccak256(abi.encode(block.chainid,address(this),address(token),uint(0),data));
    }
    function check() private view {
        require(block.chainid==31337 && tx.gasprice<=1 gwei && !token.paused(),"context");
        require(token.proof()==evidence && token.validUntil()==expires && block.timestamp<expires,"proof");
        require(token.liveLimit()==75 && token.escrow()==30000,"cover");
        for(uint i;i<4;i++) require(token.capacity(i)==25 && token.bonds(i)==5000,"centre");
    }
    function approve(address holder,bytes32 key) external {
        require(msg.sender==reviewer,"reviewer");
        check();
        (bytes32 id,bytes memory data)=proposal(holder);
        require(id==key && approvedAt[id]==0,"request");
        approvedAt[id]=block.number;
        emit TestApproval(id,msg.sender,data);
    }
    function execute(address holder,bytes32 key) external {
        require(msg.sender==operator,"operator");
        check();
        (bytes32 id,bytes memory data)=proposal(holder);
        require(key==id,"different call");
        require(approvedAt[id]!=0 && approvedAt[id]<block.number,"no prior approval");
        require(!spent[id],"consumed");
        spent[id]=true;
        (bool ok,)=address(token).call(data);
        require(ok,"issue failed");
        emit TestExecution(id,token.cumulative());
    }
}
