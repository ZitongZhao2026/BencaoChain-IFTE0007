// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
abstract contract Terms {
address public constant NCT = 0x9b6e09EAff847d20f299BE6824fEa336931A06DB;
address public constant VERIFIER = 0xfF91779312F2bd0A21c6878C0B5EFf33aD2dd768;
address public constant ALICE = 0xd000291F6B839C51D9581cDb277E602D240fCcf3;
address public constant CHEN = 0x3BB0218cEfC019411fF4a794ba631AEe849E872b;
address public constant DAVID = 0x12D2c18B32CA3280fe81A912FC8197281828c31f;
address public constant BOB = 0x51eB393d83A197b488A286D8b0E71C2d73dc046f;
bytes32 public constant BATCH = 0x0e09ca0fb8851c8140d4e52a774ce80bad1d0daea54cdf9cccfce20c011ce880;
bytes32 public constant SCHEDULE = 0x5bf6efd3ddab88244d9ad7a3f6c003914a020d6a3bccfeb4964e3fe8e2ab6d49;
bytes32 public constant PROOF = 0x1f5d8bf747ddec7136f89c156155ddac05205769475b7c52ce046fbe2f9a1801;
uint256 public constant AS_OF = 1798150320;
uint256 public constant ISSUE_END = 1799064000;
uint256 public constant CANCEL_END = 1799150400;
uint256 public constant BOOK_END = 1799193600;
uint256 public constant DELIVERY_END = 1799366400;
uint256 public constant PRICE_LIMIT = 2 gwei;
uint256 public constant PRIORITY_LIMIT = 1 gwei;
uint256 public constant EXECUTE_GAS = 1500000;
}
