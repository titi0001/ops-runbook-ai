# Incident: High API Latency

## Detection

High latency is typically detected by p95/p99 latency alerts or user reports. Confirm the
alert against the service dashboard before acting; a single noisy datapoint is not an
incident.

## Investigation steps

1. Check whether a deployment happened recently and correlate the latency increase with the
   deployment timeline.
2. Inspect upstream and downstream dependencies (databases, caches, third-party APIs) for
   saturation or elevated errors.
3. Review database query latency and connection-pool usage for the affected service.
4. Check CPU, memory, and garbage-collection metrics.
5. Look for traffic spikes or unusual request patterns at the gateway.

## Mitigation

- If the latency increase correlates with a recent deployment, follow the Application
  Deployment Rollback runbook.
- If a dependency is saturated, apply rate limiting or enable the documented degraded mode.
- Scale out the service only when resource saturation is confirmed by metrics.

## Escalation

Escalate to the on-call engineer of the owning team if latency stays above the SLO for more
than 15 minutes after mitigation started.
