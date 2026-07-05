# Application Deployment Rollback

## Purpose

This runbook describes the standard procedure to roll back an application deployment to the
last known stable version. Rollback must always prioritize reverting to the last stable
version through the standard pipeline.

## When to roll back

- Error rate or latency increased significantly right after a deployment.
- A critical functional regression is confirmed in production.
- A dependency introduced by the release is unavailable or misconfigured.

## Rollback procedure

1. Identify the last stable version in the release history (the version running before the
   incident started).
2. Announce the rollback in the incident channel and record the decision in the change record.
3. Revert the deployment to the last stable version using the standard pipeline. Never apply
   manual hotfixes directly in production.
4. Verify service health after the rollback: error rate, p95 latency, and key business
   transactions.
5. Block the faulty version from further promotion until a root-cause analysis is completed.

## Post-rollback checks

- Confirm dashboards returned to baseline for at least 30 minutes.
- Open a follow-up incident review with the owning team.
- Update the change record with the rollback outcome and the identified root cause.
