# Change Management and Deployment Approval

## Pre-deployment checklist

Before any production deployment, confirm that:

1. All automated tests and quality gates passed in CI.
2. The change has an approved change record with a named owner.
3. A rollback plan exists and the last stable version is identified.
4. Monitoring dashboards and alerts for the service are healthy.
5. The deployment window is appropriate: avoid peak traffic and announced freeze periods.

## Approval flow

- Standard changes require one approval from the owning team.
- High-risk changes (schema migrations, IAM changes, networking) require approval from both
  the owning team and the platform team.

## During the deployment

- Deploy progressively when supported (canary or rolling strategy).
- Watch error rate and latency dashboards during the rollout.

## After the deployment

- Keep heightened monitoring for at least 30 minutes.
- Update the change record with the outcome.
- Any manual production change outside this process is forbidden.
