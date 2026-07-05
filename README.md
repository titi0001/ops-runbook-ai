# OpsRunbook AI: Tool-Enabled RAG Assistant for Operational Documentation

A Node.js/TypeScript API that answers questions about **sanitized operational documentation**
— runbooks, incident procedures, and deployment standards — grounding every answer in the
documents it retrieved, and calling a **deterministic service-status tool** when the question
is about service health. It never executes changes against infrastructure.

Example questions it handles:

- "What is the procedure to roll back an application?"
- "How do I investigate increased latency in an API?"
- "What checks should be done before a production deployment?"
- "Is payments-api healthy?" *(calls the simulated status tool)*
- "Which runbooks are relevant for elevated 5xx errors?"

Portuguese phrasings of the same questions also work
("Qual é o procedimento para rollback de uma aplicação?").

## Architecture

```mermaid
flowchart TD
    C["Client / curl"] --> F["Fastify API"]
    F --> V["Input validation (Zod)"]
    V --> O["AI Orchestrator"]
    O --> R["Controlled router"]
    R -->|documentation| S["search_runbooks"]
    R -->|service health| T["get_service_status"]
    R -->|destructive / out of scope| G["Guardrail: safe guidance"]
    S --> FM["Response formatter"]
    T --> FM
    G --> FM
    FM --> OUT["answer · sources · toolsUsed · confidence · recommendedAction · requestId"]
    O -.-> L["Structured logs (pino, redacted)"]
```

The system combines context retrieval and tool calls **under explicit rules**: documentation
questions search the runbooks and answer with sources; service-health questions call a
simulated status tool; destructive or out-of-scope requests are blocked and answered with
safe guidance only. Details and trade-offs: [docs/architecture.md](docs/architecture.md).

## Quick start

Prerequisites: Node.js 20+ (no API keys required — the assistant is fully deterministic).

```bash
make install        # npm install
make dev            # start with reload on 127.0.0.1:3000
make test           # vitest (18 tests)
make eval           # 10 evaluation cases (also runs in CI)
make lint           # biome check
make run            # build and start from dist/
```

Or with Docker: `docker compose up --build`, then `bash examples/curl-requests.sh`.

## API

`POST /api/v1/ask`

```json
{ "question": "What is the procedure to roll back an application?" }
```

```json
{
  "answer": "According to \"Rollback procedure\" in deployment-rollback.md: ...",
  "sources": [{ "document": "deployment-rollback.md", "section": "Rollback procedure" }],
  "toolsUsed": ["search_runbooks"],
  "confidence": "high",
  "recommendedAction": "Follow the \"Rollback procedure\" steps in deployment-rollback.md.",
  "requestId": "req_5f0c..."
}
```

Invalid payloads return HTTP 400 with field-level details. `GET /health` returns
`{"status":"ok"}`.

## Guardrails

- **No execution.** Requests to run commands or change infrastructure (kubectl delete, IAM
  changes, restarts, real deployments) are blocked and answered with safe guidance.
- **Grounded or honest.** Answers are extracted from retrieved runbook sections; when there
  is no evidence, the answer says so (`confidence: low`) instead of inventing content.
- **Bounded tools.** At most `MAX_TOOL_CALLS` (default 3) tool invocations per request; tool
  inputs are Zod-validated and only known services can be queried.

## Observability

Every request gets a `requestId` (`req_<uuid>`), and structured pino logs record the
question, the route decision, each tool call with its duration, the retrieved documents, the
total latency, and the confidence — with secret-bearing fields redacted at the logger level.

## Quality

- **Tests:** 18 Vitest cases (tool schemas, retrieval, guardrails, API contract).
- **Evaluation:** 10 fixed cases measuring grounding, correct sources, correct tool use, and
  latency — currently **10/10 passing**; real measured results in
  [docs/evaluation.md](docs/evaluation.md).
- **CI:** lint (Biome), typecheck, tests, evaluation, and build on every push.

## Honest boundaries

The current version is **deterministic and offline**: retrieval is local term-frequency
search and answers are extractive, which makes hallucination structurally impossible — and
means no LLM API key is needed to run it. The orchestrator isolates answer composition as a
documented seam for plugging the OpenAI Responses API later, keeping the guardrails in code.
The service-status tool returns simulated data; nothing here touches real infrastructure.

## Repository layout

```text
src/api/            Fastify server (validation, request IDs, error handling)
src/agents/         controlled router (documentation / service-health / blocked)
src/services/       AI orchestrator (tool budget, formatting, logging)
src/tools/          search_runbooks (local retrieval) · get_service_status (simulated)
src/schemas/        Zod request/response contracts
src/observability/  pino logger with secret redaction
src/config/         typed environment configuration
docs/runbooks/      5 sanitized runbooks (the corpus)
docs/               architecture.md · evaluation.md
tests/              unit (tools) + integration (API) tests
examples/           curl requests script
```
