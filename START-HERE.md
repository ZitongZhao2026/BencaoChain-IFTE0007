# BencaoChain | Evidence guide

[Decision evidence and batch comparison](Evidence/Decision/README.md) covers three live supervised reviews in isolated local machines, two statements, the £4 discrepancy, a 45-hour completion and the two tariff sources. Replay checks the recorded judgments without calling an AI service. No new public transactions were made.

[G1-I75](Evidence/Integrated-75/README.md) follows the same proposals through local approval, sale and all 75 hours of simulated delivery. Use this run for full service. The earlier 1,000-second fixture could not fit one hour and tests approval only. The separate five-hour trial retains its own ledger.

[Earlier offline evidence](Evidence/Plan-B/README.md) covers the published tariff comparison, four first decisions and all 75 locally approved units. Replay verifies recorded judgments without asking a model to repeat them. The public batches remain separate.

1. Read [the session timeline and experiment map](Evidence/Unified-Audit/README.md). Compare the actual [command extracts](Evidence/Unified-Audit/session.json) with the [three public calls](Sepolia/15-signed-backing/replay.json).
2. Watch [the 4 minute 49 second walkthrough](Walkthrough.mp4). See G1-DEC at 01:25–02:33, public review at 03:58 and the separate five-hour test at 04:15.
3. With Node 18.13 or 22, enter Reproduction, run `npm ci --ignore-scripts --no-audit --no-fund`, then `npm run verify`. Installation needs the registry or a warm cache. The default check uses archived signatures only. No wallet, network requests during replay or AI credentials are needed.
4. Inspect [the refusal](Sepolia/03-rejection/), [adverse cases](BCU-Day1/agent-lab/runs/2026-12-19T21-29-56-333Z/matrix.md) and [the original integration record](Evidence/Integration/results.json). The optional historical fixture described in [Reproduction](Reproduction/README.md) is separate.

The implementation ZIP is the definitive snapshot. Its video and implementation files match the fixed commit linked from the report. The PDF and separate LaTeX bundle belong to the subsequent publication commit. The original public transactions and contracts remain unchanged.
