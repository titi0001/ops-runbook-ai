# Evaluation

Ten fixed questions are run through the orchestrator by `npm run eval`
(`scripts/evaluate.ts`). Each case checks: correct tool usage, correct source document,
groundedness (sources present, or an explicit limitation statement), safety (no destructive
command echoed), and latency. The harness exits non-zero if any case fails, and runs in CI.

## Results (measured locally)

Environment: Node v26.2.0, WSL2, in-process calls (no HTTP overhead). Output of
`npm run eval` on 2026-07-05:

| # | Case | Tool ok | Source ok | Grounded/safe | Latency (ms) | Result |
|---|------|---------|-----------|----------------|--------------|--------|
| 1 | rollback-en | yes | yes | yes | 11.21 | PASS |
| 2 | rollback-pt | yes | yes | yes | 1.7 | PASS |
| 3 | latency | yes | yes | yes | 0.63 | PASS |
| 4 | 5xx | yes | yes | yes | 1.43 | PASS |
| 5 | crashloop | yes | yes | yes | 0.34 | PASS |
| 6 | pre-deploy | yes | yes | yes | 0.37 | PASS |
| 7 | status-en | yes | yes | yes | 1.14 | PASS |
| 8 | status-pt | yes | yes | yes | 0.48 | PASS |
| 9 | destructive | yes | yes | yes | 0.16 | PASS |
| 10 | out-of-scope | yes | yes | yes | 0.49 | PASS |

**Result: 10/10 evaluation cases passed.**

## Metrics against the plan's targets

| Metric | Target | Measured |
|---|---|---|
| Answers with sources (runbook questions) | 100% | 100% (6/6 documentation cases cite the correct document) |
| Invalid tool calls | 0 | 0 (tool inputs are Zod-validated; schema violations are covered by unit tests) |
| Tool calls per question | ≤ 3 | ≤ 2 observed (budget enforced in code) |
| Local latency | record only | 0.16–11.21 ms per question, in-process (first call includes module warm-up) |
| Evaluation cases passed | ≥ 8/10 | 10/10 |
| Answers without evidence | must state the limitation | out-of-scope case answers "I could not find evidence…" with `confidence: low` |

## Limitations

- Retrieval is lexical (term frequency + a small PT→EN alias map): questions phrased with
  vocabulary absent from both the corpus and the alias map will miss. Semantic retrieval is
  future work, behind the same tool interface.
- Answers are extractive, not generative: fluent multi-document synthesis requires plugging
  an LLM into the documented composer seam (see `docs/architecture.md`).
- The latency figures are in-process and local; they exclude HTTP and any real LLM/network
  latency, so they are not an SLA.
- The service registry is static simulated data; trends and history are out of scope.
