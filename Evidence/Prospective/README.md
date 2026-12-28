# LAB-28 | One forward decision

On 28 December supervised Codex (GPT-6) reviewed one newly drawn request on a synthetic register. This was an exercise in choosing tools and stopping safely. There was no wallet, model service in the replay, public action or transaction. The public records concern earlier batches.

1. [Rules](AGENT.md) and the [tool](review.mjs) were hashed before the draw. The script sampled once from four known classes and stored a [commitment](commitment.json) to its input and salted answer. The answer was kept outside the working tree until after the decision. The runner and reviewer used the same computer. This is a local chronology, not independent timestamp certification.
2. [Actual calls](calls.jsonl) show the supervised reviewer first reading the application and then choosing the state lookup to check the class split. The register resolved the mismatch. The review stopped without querying the unused capacity and notice records. The [complete input](inputs.json) is retained for audit.
3. [First decision](decision.json) records the rationale before [answer disclosure](reveal.json). The known failure type was selected at random. The result supports only this case. It cannot establish success on unfamiliar cases or restore an earlier public AI trace.

Run `node Evidence/Prospective/review.mjs verify` from the extracted root. Replay checks all hashes, call outputs, the case definition, saved answer and order. It cannot determine from local files alone whether someone privately inspected a result. The other commands were used in the original exercise only. Do not resample.
