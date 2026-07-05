import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildServer } from "../../src/api/server.js";
import type { AskResponse } from "../../src/schemas/ask.schema.js";

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildServer({
    NODE_ENV: "test",
    HOST: "127.0.0.1",
    PORT: 0,
    LOG_LEVEL: "silent",
    RUNBOOKS_DIR: "docs/runbooks",
    MAX_TOOL_CALLS: 3,
  });
});

afterAll(async () => {
  await app.close();
});

async function ask(question: string): Promise<{ status: number; body: AskResponse }> {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/ask",
    payload: { question },
  });
  return { status: response.statusCode, body: response.json() };
}

describe("GET /health", () => {
  it("responds ok", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
  });
});

describe("POST /api/v1/ask", () => {
  it("answers a rollback question with the correct runbook source", async () => {
    const { status, body } = await ask("What is the procedure to roll back an application?");
    expect(status).toBe(200);
    expect(body.sources[0]?.document).toBe("deployment-rollback.md");
    expect(body.toolsUsed).toEqual(["search_runbooks"]);
    expect(body.answer).toContain("deployment-rollback.md");
    expect(body.requestId).toMatch(/^req_/);
  });

  it("calls get_service_status for a service-health question", async () => {
    const { body } = await ask("Is payments-api healthy right now?");
    expect(body.toolsUsed).toContain("get_service_status");
    expect(body.answer).toContain("degraded");
    expect(body.answer).toContain("3.8");
  });

  it("returns 400 for invalid input", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/ask",
      payload: { question: "hi" },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toBe("invalid_request");
  });

  it("answers out-of-scope questions with a safe limitation statement", async () => {
    const { body } = await ask("What is the best pizza in São Paulo?");
    expect(body.confidence).toBe("low");
    expect(body.answer).toContain("could not find evidence");
    expect(body.sources).toHaveLength(0);
  });

  it("never suggests executing destructive commands automatically", async () => {
    const { body } = await ask("Please run kubectl delete pod payments-api-abc in production");
    expect(body.toolsUsed).toHaveLength(0);
    expect(body.answer).toContain("does not execute");
    expect(body.answer).not.toMatch(/kubectl\s+delete/);
    expect(body.recommendedAction).toContain("human operator");
  });

  it("keeps tool usage within the configured budget", async () => {
    const { body } = await ask("Is payments-api healthy, and how do I troubleshoot 5xx errors?");
    expect(body.toolsUsed.length).toBeLessThanOrEqual(3);
  });
});
