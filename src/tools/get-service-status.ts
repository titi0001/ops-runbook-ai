/**
 * get_service_status tool — deterministic, simulated service health.
 *
 * The registry is static mock data (per the project plan): the tool never
 * touches real infrastructure. Input is validated with Zod and only known
 * services can be queried.
 */

import { z } from "zod";

export const serviceStatusInput = z.object({
  serviceName: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9][a-z0-9-]*$/, "serviceName must be a lowercase slug"),
});

export type ServiceStatusInput = z.infer<typeof serviceStatusInput>;

export interface ServiceStatus {
  service: string;
  status: "healthy" | "degraded" | "down";
  errorRate: number;
  p95LatencyMs: number;
  lastDeployment: string;
}

export class UnknownServiceError extends Error {
  constructor(readonly serviceName: string) {
    super(`unknown service: ${serviceName}`);
  }
}

const REGISTRY: Record<string, ServiceStatus> = {
  "payments-api": {
    service: "payments-api",
    status: "degraded",
    errorRate: 3.8,
    p95LatencyMs: 1240,
    lastDeployment: "2026-07-04T15:30:00Z",
  },
  "orders-api": {
    service: "orders-api",
    status: "healthy",
    errorRate: 0.2,
    p95LatencyMs: 180,
    lastDeployment: "2026-07-01T10:00:00Z",
  },
  "auth-service": {
    service: "auth-service",
    status: "healthy",
    errorRate: 0.1,
    p95LatencyMs: 95,
    lastDeployment: "2026-06-28T09:15:00Z",
  },
  "notifications-worker": {
    service: "notifications-worker",
    status: "down",
    errorRate: 100,
    p95LatencyMs: 0,
    lastDeployment: "2026-07-05T08:45:00Z",
  },
};

export function listKnownServices(): string[] {
  return Object.keys(REGISTRY).sort();
}

/** Validate the input and return the simulated status of a known service. */
export function getServiceStatus(input: unknown): ServiceStatus {
  const { serviceName } = serviceStatusInput.parse(input);
  const status = REGISTRY[serviceName];
  if (!status) throw new UnknownServiceError(serviceName);
  return status;
}
