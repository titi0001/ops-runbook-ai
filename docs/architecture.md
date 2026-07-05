# Architecture

## Overview

OpsRunbook AI is a Node.js/TypeScript API that answers questions about sanitized operational
documentation (runbooks, incident procedures, deployment standards). It combines context
retrieval and tool calling **under explicit rules**: for documentation questions it searches
the runbooks; for service-health questions it calls a simulated status tool; for out-of-scope
or destructive requests it limits itself to safe guidance and never executes changes.

```mermaid
flowchart TD
    C["Client / curl"] --> F["Fastify API"]
    F --> V["Input validation (Zod)"]
    V --> O["AI Orchestrator"]
    O --> R["Controlled router<br/>(explicit rules)"]
    R -->|documentation| S["search_runbooks<br/>(local retrieval)"]
    R -->|service health| T["get_service_status<br/>(simulated data)"]
    R -->|destructive / out of scope| G["Guardrail:<br/>safe guidance only"]
    S --> FM["Response formatter"]
    T --> FM
    G --> FM
    FM --> OUT["answer + sources + toolsUsed<br/>+ confidence + recommendedAction + requestId"]
    O -.-> L["Structured logs<br/>(pino, redacted)"]
```

## Key decisions

| Decision | Rationale | Trade-off |
|---|---|---|
| Controlled routing instead of an autonomous agent loop | Explicit, testable rules are more defensible than free-form reasoning; behavior is predictable | Less flexible for questions outside the modeled intents |
| Extractive answers grounded in retrieved sections | Hallucination is structurally impossible; every answer cites its source | Answers are less fluent than LLM-generated prose |
| Local term-frequency retrieval (first-version RAG) | Deterministic, transparent, zero external dependencies; per the plan, "simple local search in the first version" | No semantic matching; mitigated by a small PT→EN alias map |
| Simulated `get_service_status` registry | Demonstrates tool calling without touching real infrastructure | Static data; a real integration would replace the registry |
| Tool budget (`MAX_TOOL_CALLS`, default 3) | Bounds cost and prevents runaway loops by construction | A legitimate future multi-step flow would need a budget review |
| Zod at every boundary (env, request, tool input) | Invalid input fails fast with a clear 400; tool schemas are validated exactly like external input | Slight duplication between schema and TypeScript types |
| Pino with redaction paths | Logs are structured and never contain secrets, even by mistake | — |

## The LLM seam

The current composer is deterministic and extractive, so the whole system runs offline with
no API key. The orchestrator isolates answer composition, which is the seam for plugging the
OpenAI Responses API (or the Agents SDK) later: the retrieval output and tool results become
the model's context, and the guardrails (routing, tool budget, blocked intents) remain in
code, outside the model. This ordering — guardrails in code, fluency in the model — is
deliberate.

## Request lifecycle

1. Fastify assigns a `requestId` (`req_<uuid>`) and logs the incoming request.
2. Zod validates the payload (400 on failure, with field-level details).
3. The router classifies the question: documentation / service-health / blocked.
4. Tools run under the budget; every call is logged with its duration.
5. The formatter produces `answer`, `sources`, `toolsUsed`, `confidence`,
   `recommendedAction`, and echoes the `requestId`.
6. A final structured log records total duration, tools used, sources, and confidence.
