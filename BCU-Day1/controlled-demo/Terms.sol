// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
abstract contract Terms {
address public constant NCT = 0x9b6e09EAff847d20f299BE6824fEa336931A06DB;
address public constant VERIFIER = 0xfF91779312F2bd0A21c6878C0B5EFf33aD2dd768;
address public constant ALICE = 0xd000291F6B839C51D9581cDb277E602D240fCcf3;
address public constant CHEN = 0x3BB0218cEfC019411fF4a794ba631AEe849E872b;
address public constant DAVID = 0x12D2c18B32CA3280fe81A912FC8197281828c31f;
address public constant BOB = 0x51eB393d83A197b488A286D8b0E71C2d73dc046f;
bytes32 public constant BATCH = 0xc7fbf8daf3bc67ce6b406aba9f7175ac7ebd8b089987b30466ac4d76c2212bb9;
bytes32 public constant SCHEDULE = 0xd0edd4ed2890c97940ce74482ef1e9c33048f3a200770a7fbe8e1454775dbc31;
bytes32 public constant PROOF = 0x0518aefb58597163b4819550828afd3a6f2198742f1232361b38cda0f293a349;
uint256 public constant AS_OF = 1798243200;
uint256 public constant ISSUE_END = 1799150400;
uint256 public constant CANCEL_END = 1799236800;
uint256 public constant BOOK_END = 1799366400;
uint256 public constant DELIVERY_END = 1799539200;
uint256 public constant PRICE_LIMIT = 2 gwei;
uint256 public constant PRIORITY_LIMIT = 1 gwei;
uint256 public constant EXECUTE_GAS = 1500000;
}
