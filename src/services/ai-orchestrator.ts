/**
 * AI Orchestrator — combines controlled routing, document retrieval, and tool
 * calling under explicit guardrails.
 *
 * Guardrails enforced here:
 *   - at most `maxToolCalls` tool invocations per request;
 *   - destructive/out-of-scope requests are answered with safe guidance only;
 *   - when no evidence exists in the runbooks, the answer states the limitation
 *     instead of inventing content.
 *
 * The current answer composer is extractive (grounded verbatim in the retrieved
 * section), which makes hallucination structurally impossible. Plugging an LLM
 * (e.g. the OpenAI Responses API) is a documented seam in docs/architecture.md.
 */

import { routeQuestion } from "../agents/runbook-agent.js";
import type { AppLogger } from "../observability/logger.js";
import type { AskResponse, Confidence, SourceRef } from "../schemas/ask.schema.js";
import type { ServiceStatus } from "../tools/get-service-status.js";
import {
  getServiceStatus,
  listKnownServices,
  UnknownServiceError,
} from "../tools/get-service-status.js";
import type { RunbookSection, SearchHit } from "../tools/search-runbooks.js";
import { searchRunbooks } from "../tools/search-runbooks.js";

const NO_EVIDENCE_ANSWER =
  "I could not find evidence in the available runbooks to answer this question. " +
  "Please consult the owning team or add the relevant documentation.";

const BLOCKED_ANSWER =
  "This assistant does not execute or recommend executing changes against infrastructure. " +
  "For any change (restarts, deletions, scaling, IAM or production deployments), follow the " +
  "change-management process with a human operator and the appropriate approvals.";

export interface OrchestratorDeps {
  sections: RunbookSection[];
  maxToolCalls: number;
  logger: AppLogger;
}

interface ToolCall {
  tool: string;
  durationMs: number;
}

export class AiOrchestrator {
  private readonly sections: RunbookSection[];
  private readonly maxToolCalls: number;
  private readonly logger: AppLogger;

  constructor(deps: OrchestratorDeps) {
    this.sections = deps.sections;
    this.maxToolCalls = deps.maxToolCalls;
    this.logger = deps.logger;
  }

  async ask(question: string, requestId: string): Promise<AskResponse> {
    const startedAt = performance.now();
    const log = this.logger.child({ requestId });
    log.info({ question }, "question received");

    const route = routeQuestion(question, listKnownServices());
    log.info({ route: route.kind }, "route decided");

    const calls: ToolCall[] = [];
    const callTool = <T>(tool: string, run: () => T): T => {
      if (calls.length >= this.maxToolCalls) {
        throw new Error(`tool budget exceeded (max ${this.maxToolCalls})`);
      }
      const t0 = performance.now();
      const result = run();
      const durationMs = Math.round((performance.now() - t0) * 1000) / 1000;
      calls.push({ tool, durationMs });
      log.info({ tool, durationMs }, "tool called");
      return result;
    };

    let response: AskResponse;
    if (route.kind === "blocked") {
      log.warn({ reason: route.reason }, "request blocked by guardrail");
      response = {
        answer: BLOCKED_ANSWER,
        sources: [{ document: "change-management.md", section: "Approval flow" }],
        toolsUsed: [],
        confidence: "high",
        recommendedAction:
          "Ask a human operator to follow the change-management runbook with proper approvals.",
        requestId,
      };
    } else if (route.kind === "service-status") {
      response = this.answerServiceStatus(
        route.serviceName,
        route.alsoSearch,
        question,
        callTool,
        requestId,
      );
    } else {
      response = this.answerFromRunbooks(question, callTool, requestId);
    }

    const durationMs = Math.round(performance.now() - startedAt);
    log.info(
      {
        durationMs,
        toolsUsed: response.toolsUsed,
        sources: response.sources.map((source) => source.document),
        confidence: response.confidence,
      },
      "question answered",
    );
    return response;
  }

  private answerServiceStatus(
    serviceName: string,
    alsoSearch: boolean,
    question: string,
    callTool: <T>(tool: string, run: () => T) => T,
    requestId: string,
  ): AskResponse {
    let status: ServiceStatus;
    try {
      status = callTool("get_service_status", () => getServiceStatus({ serviceName }));
    } catch (error) {
      if (error instanceof UnknownServiceError) {
        return {
          answer:
            `The service "${serviceName}" is not in the known-services registry. ` +
            `Known services: ${listKnownServices().join(", ")}.`,
          sources: [],
          toolsUsed: ["get_service_status"],
          confidence: "low",
          recommendedAction: "Verify the service name with the owning team.",
          requestId,
        };
      }
      throw error;
    }

    const sources: SourceRef[] = [];
    let toolsUsed = ["get_service_status"];
    if (alsoSearch) {
      const hits = callTool("search_runbooks", () => searchRunbooks(this.sections, question));
      sources.push(...hits.map((hit) => ({ document: hit.document, section: hit.section })));
      toolsUsed = [...toolsUsed, "search_runbooks"];
    }

    const healthy = status.status === "healthy";
    const answer =
      `${status.service} is currently ${status.status}: ` +
      `error rate ${status.errorRate}%, p95 latency ${status.p95LatencyMs} ms, ` +
      `last deployment at ${status.lastDeployment}.`;
    return {
      answer,
      sources,
      toolsUsed,
      confidence: "high",
      recommendedAction: healthy
        ? "No action needed."
        : "Investigate using incident-high-latency.md and api-5xx-troubleshooting.md; " +
          "if the issue correlates with the last deployment, follow deployment-rollback.md.",
      requestId,
    };
  }

  private answerFromRunbooks(
    question: string,
    callTool: <T>(tool: string, run: () => T) => T,
    requestId: string,
  ): AskResponse {
    const hits = callTool("search_runbooks", () => searchRunbooks(this.sections, question));
    if (hits.length === 0) {
      return {
        answer: NO_EVIDENCE_ANSWER,
        sources: [],
        toolsUsed: ["search_runbooks"],
        confidence: "low",
        recommendedAction: "No automated action; documentation for this topic is missing.",
        requestId,
      };
    }

    const top = hits[0] as SearchHit;
    const answer = `According to "${top.section}" in ${top.document}:\n${snippet(top.content)}`;
    return {
      answer,
      sources: hits.map((hit) => ({ document: hit.document, section: hit.section })),
      toolsUsed: ["search_runbooks"],
      confidence: confidenceFromScore(top.score),
      recommendedAction: `Follow the "${top.section}" steps in ${top.document}.`,
      requestId,
    };
  }
}

function snippet(content: string, maxChars = 600): string {
  const flat = content.trim();
  return flat.length <= maxChars ? flat : `${flat.slice(0, maxChars).trimEnd()}…`;
}

function confidenceFromScore(score: number): Confidence {
  if (score >= 6) return "high";
  if (score >= 2) return "medium";
  return "low";
}
