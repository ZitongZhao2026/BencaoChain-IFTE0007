// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

// No-to eth_call only. Return fixed-width ABI words instead of a dynamic bytes[].
// All 19 common getters return one word. In each holder group only award returns three.
contract ReadViews {
    constructor(address target, bytes[] memory inputs) {
        uint count = inputs.length;
        require(target.code.length != 0 && (count == 19 || count == 13));
        uint256 words = count == 19 ? 19 : 15;
        bytes memory output = new bytes(words * 32);
        uint cursor;
        for (uint i; i < count; ++i) {
            uint width = count == 13 && i == 1 ? 96 : 32;
            (bool ok, bytes memory value) = target.staticcall(inputs[i]);
            require(ok && value.length == width);
            for (uint j; j < width; j += 32) {
                assembly ("memory-safe") {
                    mstore(add(add(output, 32), cursor), mload(add(add(value, 32), j)))
                }
                cursor += 32;
            }
        }
        require(cursor == output.length);
        assembly ("memory-safe") { return(add(output, 32), mload(output)) }
    }
}
