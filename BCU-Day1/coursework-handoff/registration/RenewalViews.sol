// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

// Read-only simulation with no recipient. No deployment or transaction.
// Same 19 general getters, then four groups of 13 with three words for each award.
contract RenewalViews {
    constructor(address target, bytes[] memory queries) {
        require(queries.length == 71 && target.code.length != 0);
        bytes memory answers = new bytes(79 * 32);
        uint cursor;
        for (uint i; i < 71; ++i) {
            (bool ok, bytes memory answer) = target.staticcall(queries[i]);
            uint width = i >= 19 && (i - 19) % 13 == 1 ? 96 : 32;
            require(ok && answer.length == width);
            for (uint j; j < width; j += 32) {
                assembly ("memory-safe") {
                    mstore(add(add(answers,32),cursor), mload(add(add(answer,32),j)))
                }
                cursor += 32;
            }
        }
        require(cursor == answers.length);
        assembly ("memory-safe") { return(add(answers,32),mload(answers)) }
    }
}
