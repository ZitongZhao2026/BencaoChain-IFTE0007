// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
// Single-use synthetic backing. No external signature callbacks or generic execution.
import "./Terms.sol";
import "./Lifecycle.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

contract Backing is Terms {
    address public immutable gate;
    Lifecycle public immutable asset;
    bytes32 private constant MARKER = keccak256(hex"ef010063c0c19a282a1b52b07dd5a65b58948a07dae32b");
    bytes32 private constant BACKING = keccak256("RegisterBacking(bytes32 batch,address gate,address token,address operator,bytes32 schedule,bytes32 proof,uint256 version,uint256 hoursPerCentre,uint256 bondPencePerCentre,uint256 escrowPence,uint256 cap,uint256 expiry,uint256 submitBefore)");
    bytes32 private constant DELIVERY = keccak256("ConfirmDelivery(address token,bytes32 batch,uint256 booking,uint256 centre,uint256 quantity,bytes32 meter,uint256 submitBefore)");
    function _hashTypedDataV4(bytes32 h) private view returns(bytes32) {
        bytes32 domain=keccak256(abi.encode(
          keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
          keccak256("BCU synthetic evidence only"),keccak256("1"),block.chainid,address(this)));
        return MessageHashUtils.toTypedDataHash(domain,h);
    }
    constructor() {
        require(block.chainid==11155111 && VERIFIER.codehash==MARKER,"wrong chain or delegation");
        gate=msg.sender;
        // The gate creates this adapter first and the token second.
        asset=Lifecycle(address(uint160(uint256(keccak256(abi.encodePacked(hex"d694",msg.sender,hex"02"))))));
    }
    function checkRole() external view returns(bool){
        return block.chainid==11155111 && VERIFIER.codehash==MARKER;
    }
    function digest(uint256 until) public view returns(bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(BACKING,BATCH,gate,address(asset),NCT,
          SCHEDULE,PROOF,uint256(1),uint256(25),uint256(5000),uint256(30000),uint256(75),BOOK_END,until)));
    }
    function verify(bytes32 h,bytes calldata sig,uint256 until) private view {
        require(block.chainid==11155111 && VERIFIER.codehash==MARKER && block.timestamp<until,"context");
        require(sig.length==65,"missing or unsupported signature");
        require(ECDSA.recover(h,sig)==VERIFIER,"wrong key");
    }
    function register(uint256 until,bytes calldata sig) external {
        require(msg.sender==gate && block.timestamp>=AS_OF && until<=ISSUE_END && until<=block.timestamp+24 hours,"registration scope");
        require(asset.issuer()==gate && asset.verifier()==address(this) && asset.schedule()==SCHEDULE && asset.proof()==0,"binding");
        verify(digest(until),sig,until);
        asset.attest([uint256(25),25,25,25],[uint256(5000),5000,5000,5000],30000,PROOF,BOOK_END);
        require(asset.liveLimit()==75 && asset.proof()==PROOF,"backing");
    }
    // Metering uses a separate message type, a distinct record and the original timing checks.
    function deliver(uint256 booking,uint256 centre,uint256 quantity,bytes32 meter,uint256 until,bytes calldata sig) external {
        require(until<=DELIVERY_END && asset.proof()==PROOF,"delivery scope");
        verify(_hashTypedDataV4(keccak256(abi.encode(DELIVERY,address(asset),BATCH,booking,centre,quantity,meter,until))),sig,until);
        asset.deliver(booking,centre,quantity,meter);
    }
}
