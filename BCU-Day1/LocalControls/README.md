# Local corrections to the timing controls

This directory contains the corrected local source and the isolated evidence for Appendix D. It has no public release path. Keep it inside BCU-Day1. The original lab, public sources and receipts alongside it remain the basis of Appendices A to C. The frozen reviewer and original G1-03 contract do not import this directory. The later independent trial compiled this corrected contract separately (Appendix F).

## What changed

* [Lifecycle.sol](lifecycle/Lifecycle.sol) uses booking close as service opening for this batch. A booking takes consecutive whole hours. Confirmation must occur at or after the later of opening and confirmation of the booking plus the full duration, and strictly before delivery close. The booking guard also rejects durations that cannot finish under that rule. Capacity in a centre pools parallel devices. That aggregate check cannot establish a physical schedule or authenticate a meter.
* [maintenance.mjs](maintenance.mjs) requires real UTC dates, positive half-open intervals, the dated synthetic M-17 at centre B and complete separation of the two intervals. The [loader](lifecycle/lab.mjs), [inspection](agent-lab/inspect.mjs) and [review](agent-lab/gate.mjs) use the same predicate. Exact source comparisons are retained. An invented non-overlapping notice remains inadmissible. The original batch and notice are unchanged.
* [evm.mjs](agent-lab/evm.mjs) checks the corrected input hashes and compiled build separately. The pinned original record supplies the expected pre-issue state only. The local scenario file retains the normal sequence for the inspection adapter. The historic adverse suite is preserved in the parent lab. Its early delivery examples, including the low-escrow scenario, are observations of the earlier implementation and cannot be counted as reruns against this source.

## Reproduce Appendix D

Use Node.js 18.13.0 and the dependencies in the parent package. After installing them as described in the top-level README, run these commands from BCU-Day1 in a disposable extraction.

    node LocalControls/check.mjs > local-observation.json
    diff -u LocalControls/results.json local-observation.json

The script compiles with Solidity 0.8.30, verifies the creation bytecode hash, and uses an in-memory Ganache provider with zero accounts. It reads compiler locations for immutable fields and storage, supplies a pre-existing synthetic booking or balance through per-call overrides, and calls only book and deliver on the corrected runtime. Each check discards the override and checks that no code persisted. It also evaluates the maintenance predicate and the review gate using the original inspection record. No deployment, issuance, signature, public RPC, or transaction is required. Expected output is in [results.json](results.json). These focused checks do not constitute a full replay of the original suite or evidence of human approval.

The old approval interface is historical. The frozen reviewer already separates preparation, request, receipt and verification times and checks each unanchored gas quote against the fee ceiling. It denies execution even after successful review. Do not use historic timestamps as consent.
