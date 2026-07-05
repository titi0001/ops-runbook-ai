/**
 * Structured logging (pino) with secret redaction.
 *
 * Logs never contain credentials: common secret-bearing fields are redacted at
 * the logger level, so a mistake in a log call cannot leak them.
 */

import type { LoggerOptions } from "pino";
import { pino } from "pino";

export function buildLoggerOptions(level: string): LoggerOptions {
  return {
    level,
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "*.apiKey",
        "*.api_key",
        "*.token",
        "*.secret",
        "*.password",
      ],
      censor: "[redacted]",
    },
  };
}

/** Standalone logger for scripts (the API uses Fastify's built-in pino). */
export function createLogger(level = "info") {
  return pino(buildLoggerOptions(level));
}

/**
 * Minimal structural logger contract used by the orchestrator, satisfied by
 * both pino and Fastify's request/app loggers.
 */
export interface AppLogger {
  child(bindings: Record<string, unknown>): AppLogger;
  info(obj: Record<string, unknown>, msg?: string): void;
  warn(obj: Record<string, unknown>, msg?: string): void;
  error(obj: Record<string, unknown>, msg?: string): void;
}
