import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  getServiceStatus,
  listKnownServices,
  UnknownServiceError,
} from "../../src/tools/get-service-status.js";

describe("getServiceStatus", () => {
  it("returns the simulated status for a known service", () => {
    const status = getServiceStatus({ serviceName: "payments-api" });
    expect(status).toEqual({
      service: "payments-api",
      status: "degraded",
      errorRate: 3.8,
      p95LatencyMs: 1240,
      lastDeployment: "2026-07-04T15:30:00Z",
    });
  });

  it("rejects an unknown service", () => {
    expect(() => getServiceStatus({ serviceName: "ghost-api" })).toThrow(UnknownServiceError);
  });

  it("rejects an invalid service name (schema validation)", () => {
    expect(() => getServiceStatus({ serviceName: "Payments API!" })).toThrow(ZodError);
    expect(() => getServiceStatus({})).toThrow(ZodError);
  });

  it("lists the known services deterministically", () => {
    expect(listKnownServices()).toEqual([
      "auth-service",
      "notifications-worker",
      "orders-api",
      "payments-api",
    ]);
  });
});
