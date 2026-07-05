# API 5xx Error Troubleshooting

## Triage for elevated 5xx errors

1. Identify which endpoints and status codes (500, 502, 503, 504) dominate the error volume.
2. Check the status and recent deployments of the affected API service.
3. Correlate the error window with infrastructure events: restarts, scaling activity, or
   configuration changes.

## Common causes

- A recent deployment with a defect (see the Application Deployment Rollback runbook).
- Downstream dependency failures surfacing as 502/504 at the edge.
- Resource exhaustion: connection pools, memory, or file descriptors.
- Misconfigured timeouts between the gateway and the service.

## Checks

- Application logs for stack traces around the first error occurrence.
- Gateway and load-balancer error rates and upstream health.
- Dependency health and circuit-breaker state.

## Related runbooks

- Application Deployment Rollback
- Incident: High API Latency
