/**
 * Fastify API: input validation (Zod), request IDs, structured logs, and the
 * /api/v1/ask endpoint backed by the AI orchestrator.
 */

import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import type { FastifyInstance } from "fastify";
import Fastify from "fastify";
import type { Env } from "../config/env.js";
import { loadEnv } from "../config/env.js";
import { buildLoggerOptions } from "../observability/logger.js";
import { askSchema } from "../schemas/ask.schema.js";
import { AiOrchestrator } from "../services/ai-orchestrator.js";
import { loadRunbooks } from "../tools/search-runbooks.js";

export async function buildServer(env: Env = loadEnv()): Promise<FastifyInstance> {
  const app = Fastify({
    logger: buildLoggerOptions(env.LOG_LEVEL),
    genReqId: () => `req_${randomUUID().replaceAll("-", "")}`,
    disableRequestLogging: false,
  });

  const sections = loadRunbooks(env.RUNBOOKS_DIR);
  app.log.info({ runbooksDir: env.RUNBOOKS_DIR, sections: sections.length }, "runbooks loaded");

  const orchestrator = new AiOrchestrator({
    sections,
    maxToolCalls: env.MAX_TOOL_CALLS,
    logger: app.log,
  });

  app.get("/health", async () => ({ status: "ok" }));

  app.post("/api/v1/ask", async (request, reply) => {
    const parsed = askSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: "invalid_request",
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
        requestId: request.id,
      });
    }
    return orchestrator.ask(parsed.data.question, String(request.id));
  });

  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error }, "unhandled error");
    reply.code(500).send({ error: "internal_error", requestId: request.id });
  });

  return app;
}

const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const env = loadEnv();
  const app = await buildServer(env);
  await app.listen({ host: env.HOST, port: env.PORT });
}
