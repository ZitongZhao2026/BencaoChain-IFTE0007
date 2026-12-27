// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
// Single-use synthetic backing. No external signature callbacks or generic execution.
import "./Terms.sol";
import "./Lifecycle.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

contract Backing {
address private constant VERIFIER = 0xfF91779312F2bd0A21c6878C0B5EFf33aD2dd768;
bytes32 private constant BATCH = 0x0e8591875df78c5044ce0dad85bbcfed13d54727de86aae2317ce949586953aa;
bytes32 private constant PROOF = 0xe1c571e434d90d35820bfa8e857ed3e6e05906448b7969c5f2b95b3cd2318a59;
uint256 private constant AS_OF = 1798315200;
uint256 private constant ISSUE_END = 1799150400;
uint256 private constant BOOK_END = 1799539200;
uint256 private constant DELIVERY_END = 1799712000;
    address public immutable gate;
    Lifecycle public immutable asset;
    bytes32 private constant MARKER = keccak256(hex"ef010063c0c19a282a1b52b07dd5a65b58948a07dae32b");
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
    function verify(bytes32 h,bytes calldata sig,uint256 until) private view {
        require(block.chainid==11155111 && VERIFIER.codehash==MARKER && block.timestamp<until,"context");
        require(sig.length==65,"missing or unsupported signature");
        require(ECDSA.recover(h,sig)==VERIFIER,"wrong key");
    }
    function register() external {
        require(msg.sender==gate && gate.code.length==0 && block.timestamp>=AS_OF && block.timestamp<ISSUE_END,"registration scope");
        asset.attest([uint256(25),25,25,25],[uint256(5000),5000,5000,5000],30000,PROOF,BOOK_END);
    }
    // Metering uses a separate message type, a distinct record and the original timing checks.
    function deliver(uint256 booking,uint256 centre,uint256 quantity,bytes32 meter,uint256 until,bytes calldata sig) external {
        require(until<=DELIVERY_END && asset.proof()==PROOF,"delivery scope");
        verify(_hashTypedDataV4(keccak256(abi.encode(DELIVERY,address(asset),BATCH,booking,centre,quantity,meter,until))),sig,until);
        asset.deliver(booking,centre,quantity,meter);
    }
}
