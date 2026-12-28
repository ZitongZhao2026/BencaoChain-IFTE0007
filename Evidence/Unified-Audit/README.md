# From the proposed allocation to Alice's two balances

The recorded task was to check whether the proposed call could safely proceed to a human decision. The desk built the transaction. Codex inspected it. The account holder decided whether to sign. The contract enforced order. Those functions have different evidence.

## What happened on 27 December 2026

[Session extracts](session.json) contain six command excerpts and five messages from the original supervised turns. The following English guide interprets the Chinese messages. Clock lines record the command session in UTC. A turn end places a bound on the original conversation record. Local clocks and transcripts cannot independently authenticate authorship or prove who held a key. The extracts were assembled on 28 December after issue. They do not alter the original [later review](../Agent-Audit/01-agent-decision.json).

| UTC | Observation or decision | Independent comparison |
|---|---|---|
| After deployment | Reconstruct the registration and inspect the limit of 75, zero issued and unused request. | [Deployment](../../Sepolia/15-signed-backing/deploy.json) |
| 10:34:17 | Read the proposed recipient, 12 protected and 8 saleable units, nonce 15, zero value, fee ceiling, intent and request. Tell the operator to refuse a different destination, upgrade or sponsorship. | [Approval proposal](../Agent-Audit/03-unsigned-intent.json) and signed call in [approval archive](../../Sepolia/15-signed-backing/approve.json). The session turn ended at 10:37:12. |
| 10:38:36 block, 10:39:36 session output | Confirm HumanApproval and distinguish approval from issue. Both balances were still zero. | [Receipt and three reads](../../Sepolia/15-signed-backing/approve.json) |
| 10:40:11 | Decode executeAlice. Check that the previous transaction, approval block hash, issuer, recipient, deadline, request and award match. | The second argument is the hash of block 12422652. The first is the same intent as in the approval. |
| 10:41:17 | Check both sets of estimates and the unsigned digest. Ask the operator to refuse discrepancies or extra permissions. | [Execution archive](../../Sepolia/15-signed-backing/execute.json). The turn ended at 10:42:45, before inclusion at 10:45:48. |
| 10:46:34 session output | Reconcile the two credits, cumulative issue of 20 and consumed request. | [Three-provider observations](../../Sepolia/15-signed-backing/balances.json) |

The public intent commits to an award, not to an AI transcript. The recorded agent checked the machine proposal before execution. The evidence does not establish that it originated the grant or read M-17 during that public session. The lab documents the earlier evidence-selection task. The separate later review already knew the result. Neither is substituted for the original session.

## Experiment boundaries

| Record | Question and setting | Scope of the result |
|---|---|---|
| [G1-LAB-02](../../BCU-Day1/agent-lab/runs/2026-12-19T21-29-56-333Z/tools.jsonl) | Can the agent choose a notice, reject swapped classes and form a proposal? | Simulated decision and reconciliation, no public approval. |
| [G1-03](../../Sepolia/13-approved-issuance/05-chain-replay.json) | Can the original scheme fund three awards? | 20, 49, 75 cumulative. Earlier [refusal](../../Sepolia/03-rejection/) is a separate attempt. The later proposal corroborates the request identifier. It postdates the refusal. |
| [G1-CONTROLLED-DEMO](../../Sepolia/14-controlled-demo/attest-reconciled-12416781.json) | Did a wallet change the reviewed type? | Registration succeeded, type 4 instead of 2. No issue. |
| [G1-SIGNED-BACKING](../../Sepolia/15-signed-backing/replay.json) | Can the issuer bypass prior approval? | Revised gate binds one award. Issue after approval was observed. Bypass refusals were simulated locally. Unused backing of 55 cannot be issued through this gate. |
| [Integration](../Integration/results.json) | Can the revised tokens be sold and exercised? | Same public inputs and three runtime programs through rebooking locally. Test verifier for delivery. At service opening plus five hours 15 remain recorded, none open to new booking. |
| [LAB-28](../Prospective/decision.json) and [notice exercise](Notice/decision.json) | Can the reviewer select evidence before answer disclosure? | Separate synthetic cases. C2 supersedes C1 only for A-3. C3 was irrelevant. The end boundary was exactly midnight UTC. |

The deployments have distinct resources and addresses. They share the one-hour unit, protected and saleable classes, and £4 service charge. G1-03 times service from booking. The revision also requires the service window to have opened. Totals must never be added. Original G1-03 aliases are listed in Appendix A. The buyer in the local sale received no initial grant.

Run the main reproduction command from the ZIP. The historical refusal check compares two providers' original requests and responses. The observation starts at the snapshot of block 12398863. The empty log range begins at the **next** block and ends at 12398882 inclusive. The wallet text records rejection. Neither a missing log nor a nonce can prove a person's click. No current chain state is inferred.
