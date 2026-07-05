# Kubernetes Pod Failure (CrashLoopBackOff)

## Diagnosis

1. Describe the pod and inspect its state, restart count, and last termination reason.
2. Read the current and previous container logs for the failing pod.
3. Review recent namespace events: image pull errors, OOMKilled terminations, and failed
   probes.

## Common causes

- Application crash on startup caused by configuration errors or missing secrets.
- OOMKilled: the memory limit is lower than actual usage.
- Failing liveness or readiness probes with overly aggressive thresholds.
- Broken image or wrong image tag published by a release.

## Resolution guidance

- Configuration issues: fix the configuration or secret reference and redeploy through the
  standard pipeline.
- OOMKilled: review memory requests and limits with the owning team before changing them.
- Probe failures: validate the endpoint behavior and probe timings in staging first.

All changes must follow the change-management process. Do not edit live resources manually.
