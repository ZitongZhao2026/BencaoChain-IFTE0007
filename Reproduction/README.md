# Offline evidence verification

Use the extracted implementation ZIP. In this directory run:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run verify
```

Only installation needs registry access or a populated npm cache. The verifier uses Node built-ins, local inputs and 58 locked packages. It checks the manifest from the extracted root, compares the times in the three providers' original responses, checks the prospective record, reconstructs the three signed public calls and balances, and runs both local integration paths. No wallet, public RPC endpoint, external AI service or transaction is needed. A failed check exits non-zero. The final line reports 15 outstanding units, 2,000 pence credited and 28,000 pence held.

The verifier stages archived inputs and installed dependencies in a new temporary directory and removes it on exit. The original scripts expect OpenZeppelin under BCU-Day1/node_modules. Staging supplies exactly that layout without editing them. A Node preload blocks outgoing HTTP, fetch and socket connections in replay children. This is an application guard, not an operating system sandbox. Never run a signing desk to mark the work.

## Recorded environments

* [macOS ARM64, Node 18](records/macos.txt) ran the cleanly installed suite.
* [Ubuntu 24.04, Node 22](records/ubuntu.txt) ran the same core suite in [GitHub Actions](https://github.com/ZitongZhao2026/BencaoChain-IFTE0007/actions/runs/52389648470). See the [test commit](https://github.com/ZitongZhao2026/BencaoChain-IFTE0007/tree/b2a941d2638b74e4f63ff443e775b4928eb4105a/Reproduction). These counts describe the respective validation trees before publication. Final packaging changes the number of manifest entries. The test did not validate Windows or legacy Ganache installation.

## Time evidence

The interface derives expiry from reference time plus 900 seconds or an earlier deadline. The contract enforces the supplied cutoff, a recent block hash, intent and live state. It does not recover the reference timestamp. [Measured ages](timing.json) come from independent comparisons of retained block headers. The 432-second interval measures a different clock, the lifetime of an issuer decision, limited to 1,800 seconds.
