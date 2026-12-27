// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
abstract contract Terms {
address public constant NCT = 0x9b6e09EAff847d20f299BE6824fEa336931A06DB;
address public constant VERIFIER = 0xfF91779312F2bd0A21c6878C0B5EFf33aD2dd768;
address public constant ALICE = 0xd000291F6B839C51D9581cDb277E602D240fCcf3;
address internal constant CHEN = 0x3BB0218cEfC019411fF4a794ba631AEe849E872b;
address internal constant DAVID = 0x12D2c18B32CA3280fe81A912FC8197281828c31f;
address internal constant BOB = 0x51eB393d83A197b488A286D8b0E71C2d73dc046f;
bytes32 public constant BATCH = 0x0e8591875df78c5044ce0dad85bbcfed13d54727de86aae2317ce949586953aa;
bytes32 public constant SCHEDULE = 0x50922d9813eeea670d6e3ebefd91b848f09432f16b21b66e4ddbf3779c65fdfe;
bytes32 public constant PROOF = 0xe1c571e434d90d35820bfa8e857ed3e6e05906448b7969c5f2b95b3cd2318a59;
uint256 internal constant AS_OF = 1798315200;
uint256 internal constant ISSUE_END = 1799150400;
uint256 internal constant CANCEL_END = 1799236800;
uint256 internal constant BOOK_END = 1799539200;
uint256 internal constant DELIVERY_END = 1799712000;
uint256 public constant PRICE_LIMIT = 2 gwei;
uint256 public constant PRIORITY_LIMIT = 1 gwei;
uint256 public constant EXECUTE_GAS = 1500000;
}
