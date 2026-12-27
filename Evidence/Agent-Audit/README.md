# Evidence for a supervised decision

The agent checks whether a grant would expose protected hours to sale. It may read records, trace a referenced notice, compare an award, propose a call and reconcile results. It cannot authorise or send an issue. The controlling instruction is [AGENT.md](../../BCU-Day1/AGENT.md).

| Question | Record | Scope |
|---|---|---|
| Which tools did Codex actually choose in the original exercise? | [Timestamped tool calls](../../BCU-Day1/agent-lab/runs/2026-12-19T21-29-56-333Z/tools.jsonl) | Local G1-LAB-02. Follow M-17, refuse 8/12, propose 12/8, compare a mock decision and reconcile the simulation. |
| Which public request was declined? | [Wallet rejection](../../Sepolia/03-rejection/02-wallet-rejection.txt) | G1-03 only. This record predates the final trial. |
| What did the desk present? | [Previews](03-unsigned-intent.json) and [time sequence](04-handoff-timeline.json) | G1-SIGNED-BACKING. Three historical proposals and review data extracted from the pre-broadcast handoff files. Wallet preview permission confers no authority to issue. |
| What was approved and executed? | [Approval](05-human-approval.json), [execution](06-execution-reconciliation.json) and [raw records](../../Sepolia/15-signed-backing/) | The public event binds the intent and request to a prior block. The same account executed it later. Control of that account by a particular person is not proved. |
| Can an agent review that award again? | [Later review](01-agent-decision.json) and three saved outputs | Supervised retrospective review. Terms identify M-17, so inspect the notice before checking the historical preview. The reviewer knew the outcome. The tool views omit the receipts. No claim of a contemporaneous public AI trace or a blind prediction. |

From the extracted root follow the [installation instructions](../../README.md), then run `node Evidence/Agent-Audit/verify-evidence.mjs`. Compare stdout with [verification.txt](verification.txt). The verifier reruns the three review tools, the historical receipt reconstruction and the balance audit. No AI account is required. Local timestamps and file hashes document provenance but do not independently certify when a file existed. Private session data are excluded.

For individual calls, run `node evidence-review.mjs terms`, then `notice` and `inspect` in BCU-Day1/signed-backing, retaining the same command prefix. Each takes only the named mode, reads the fixed files and returns JSON. A failed assertion stops the review. These historical calls must never be sent again.
