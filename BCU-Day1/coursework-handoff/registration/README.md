# G1-COURSE-DEMO verifier review

The proposal covers one registration of synthetic backing by the verifier. No tokens move. The verifier submits no ETH value. Gas is paid in Sepolia test ETH. Registration can happen only once. The service contract accepts data from the verifier and cannot authenticate off-chain capacity or safeguarded funds. An incorrect registration would prevent correction in this instance.

The supervised reviewer followed the dated batch and backing record to M-17. The closure at B ended on 25 December 2026 at 00:00 UTC, before the 6–8 January 2027 service period. Each centre has 25 hours and a simulated £50 bond at £2 per hour. Reserving the largest centre leaves 75 hours. The £300 simulated escrow at £4 per hour supports the same limit. The £100 capacity fee is separate. These are classroom assumptions. No institution has supplied real capacity, collateral or money.

The proposed change is from a zero registered limit to 75, and from zero simulated escrow to 30,000 pence. The expected Evidence event must contain the exact proof, 75 and the expiry on 6 January 2027 at 00:00 UTC. Cumulative issuance and both balances for Alice must remain zero. The unique review reference binds the batch, chain, verifier, contract, proof version and encoded function call. The contract rejects repeat registration by requiring the prior proof to be empty. The review reference is maintained outside the contract.

## Evidence boundary

- The operator accepted a separate review of this deployment while preserving the late wallet response. The deployment decision has no authority over registration.
- The initial simulation stopped at 600,000 gas. The estimate-based proposal has a limit of 1,800,000 at a maximum 1.5 gwei per gas, including a maximum 1 gwei priority fee. The maximum charge is 0.0027 test ETH. The issuer's contract limit remains 2 gwei.
- The first estimate-based check stopped at a comparison between those different limits. The next snapshot stopped when Nodies rejected a 53-block event query. Both are retained. Never assemble a successful observation from incomplete sessions.
- An independent snapshot can establish feasibility only. An actual registration still requires a separate human decision covering the exact proposal, a new two-round review with independent providers, an exact wallet check, personal confirmation, and verification of the public receipt, event and before/after state. Issuance approval and execution require separate decisions.
