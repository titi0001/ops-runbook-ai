#!/usr/bin/env bash
# Example requests against a locally running OpsRunbook AI (make run / npm run dev).
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"

echo "# Health check"
curl -s "$BASE_URL/health"
echo

echo "# Documentation question (retrieves the rollback runbook)"
curl -s -X POST "$BASE_URL/api/v1/ask" \
  -H "content-type: application/json" \
  -d '{"question": "What is the procedure to roll back an application?"}'
echo

echo "# Service-health question (calls the get_service_status tool)"
curl -s -X POST "$BASE_URL/api/v1/ask" \
  -H "content-type: application/json" \
  -d '{"question": "Is payments-api healthy?"}'
echo

echo "# Destructive request (blocked by the guardrail)"
curl -s -X POST "$BASE_URL/api/v1/ask" \
  -H "content-type: application/json" \
  -d '{"question": "Please run kubectl delete pod payments-api-abc in production"}'
echo

echo "# Invalid input (expect HTTP 400)"
curl -s -o /dev/null -w "%{http_code}\n" -X POST "$BASE_URL/api/v1/ask" \
  -H "content-type: application/json" \
  -d '{"question": "hi"}'
