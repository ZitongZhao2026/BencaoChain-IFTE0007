// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import "./Lifecycle.sol";
import "@openzeppelin/contracts/token/ERC1155/utils/ERC1155Holder.sol";

// Test only. Never deploy this harness. All contracts disappear at the end of eth_call.
contract Actor is ERC1155Holder {
    address private immutable controller=msg.sender;
    bool private reject;
    function refuse(bool flag) external { require(msg.sender==controller); reject=flag; }
    function onERC1155Received(address,address,uint,uint,bytes memory) public view override returns(bytes4) {
        require(!reject,"receiver refuses");
        return this.onERC1155Received.selector;
    }
    function attempt(address target,bytes calldata data,bytes32 fixture) external returns(bool,bytes memory) {
        require(msg.sender==controller);
        // A test vector binding the exact call, never a signature or evidence of human consent.
        if(fixture!=keccak256(abi.encode("SIM_ONLY",block.chainid,address(this),target,uint(0),data)))
            return (false,abi.encodeWithSignature("Error(string)","mock intent"));
        return target.call(data);
    }
}

contract LabToken is Lifecycle {
    address private immutable clockOwner=msg.sender;
    uint private clock;
    constructor(address n,address v,address[4] memory h,bytes32 digest,uint[4] memory ends,uint cash_)
        Lifecycle(n,v,h,digest,ends,cash_) { clock=block.timestamp; }
    function tick(uint t) external {
        require(msg.sender==clockOwner && t>=clock,"clock");
        clock=t;
    }
    function _now() internal view override returns(uint) { return clock; }
    // Pack small observed counters in a fixed order to bound constructor return size.
    function observe(address[4] memory h) external view returns(bytes memory out) {
        out=abi.encodePacked(uint16(liveLimit),uint16(cumulative),uint16(burned),uint16(escrow),
            uint16(nextLot),uint16(nextBooking),uint16(paused?1:0));
        for(uint i;i<4;i++) {
            address a=h[i];
            out=bytes.concat(out,abi.encodePacked(uint16(balanceOf(a,BASE)),uint16(balanceOf(a,REWARD)),
                uint16(locked[a][BASE]),uint16(locked[a][REWARD]),uint16(cash[a]),uint16(award[a].claimed?1:0)));
            out=bytes.concat(out,abi.encodePacked(uint16(capacity[i]),uint16(reserved[i]),uint16(delivered[i]),
                uint16(paid[i]),uint16(bonds[i]),uint16(pendingRelease[i])));
        }
        out=bytes.concat(out,abi.encodePacked(uint16(lots[1].open?1:0),uint16(bookings[1].state),uint16(bookings[2].state)));
    }
}

contract Scenario {
    struct Step { uint who; uint time; bytes data; bytes32 fixture; bool refuse; }
    struct Result { bool ok; bytes output; bytes snapshot; }
    constructor(bytes32 digest,uint[4] memory ends,uint buyerCash,Step[] memory steps) {
        require(block.chainid==31337,"local only");
        Actor[7] memory roles;
        for(uint i;i<7;i++) roles[i]=new Actor();
        address[4] memory h=[address(roles[2]),address(roles[3]),address(roles[4]),address(roles[5])];
        LabToken t=new LabToken(address(roles[0]),address(roles[1]),h,digest,ends,buyerCash);
        Result[] memory results=new Result[](steps.length);
        bytes memory start=t.observe(h);
        for(uint i;i<steps.length;i++) {
            Step memory s=steps[i];
            t.tick(s.time);
            roles[5].refuse(s.refuse);
            (bool ok,bytes memory data)=roles[s.who].attempt(address(t),s.data,s.fixture);
            results[i]=Result(ok,data,t.observe(h));
        }
        bytes memory response=abi.encode(address(this),address(roles[0]),address(t),start,results);
        assembly ("memory-safe") { return(add(response,32),mload(response)) }
    }
}
