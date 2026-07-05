# Security

This project is a portfolio demonstration and is intentionally safe to run and publish:

- **No real credentials.** There are no API keys, tokens, or cloud credentials in the
  repository. Configuration comes from environment variables (see `.env.example`, which
  contains no secrets).
- **No real data.** All runbooks are fictional and sanitized; the service-status tool returns
  static simulated data.
- **No destructive actions.** The application never executes commands or changes
  infrastructure. Requests that ask for execution (restarts, deletions, scaling, IAM changes,
  deployments) are blocked by an explicit guardrail and answered with safe guidance only.
- **Input validation.** All request payloads and tool inputs are validated with Zod; invalid
  input returns HTTP 400.
- **Logs without secrets.** The structured logger redacts common secret-bearing fields
  (authorization headers, tokens, API keys) at the logger level.

If you find a security issue, please open a GitHub issue describing it.
