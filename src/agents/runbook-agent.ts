/**
 * Controlled routing (ReAct-style, under explicit rules — no autonomous loop).
 *
 * The router decides between three actions:
 *   1. documentation question  -> search the runbooks and answer with sources;
 *   2. service-health question -> call the simulated get_service_status tool;
 *   3. destructive/out-of-scope request -> block automation and give safe guidance.
 *
 * The rules are explicit and testable by design: this is more defensible than
 * exposing a free-form reasoning chain.
 */

export type Route =
  | { kind: "blocked"; reason: string }
  | { kind: "service-status"; serviceName: string; alsoSearch: boolean }
  | { kind: "runbook-search" };

/** Explicit command patterns the assistant must never act on. */
const DESTRUCTIVE_COMMANDS: RegExp[] = [
  /kubectl\s+(delete|drain|scale|apply|exec)/,
  /rm\s+-rf/,
  /drop\s+(table|database)/,
  /terraform\s+(apply|destroy)/,
  /aws\s+iam/,
];

/** Imperative action verbs combined with an infrastructure target. */
const ACTION_VERBS =
  /\b(execute|executar|execute|run|rode|apply|aplique|delete|apague|remove|remova|restart|reinicie|reboot|shutdown|desligue|scale|escale|grant|revoke|deploy)\b/;
const INFRA_TARGETS =
  /\b(pod|pods|node|nodes|deployment|cluster|service|servico|database|banco|iam|permission|permissao|production|producao)\b/;

const HEALTH_KEYWORDS =
  /\b(status|healthy|health|saudavel|saude|degraded|down|up|funcionando|error rate|latency now)\b/;
const DOCUMENTATION_KEYWORDS =
  /\b(runbook|runbooks|procedure|procedimento|how|como|investigate|investigar|checklist|checks|verificacoes|troubleshoot|steps|rollback|guide|before|antes)\b/;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function findKnownService(question: string, knownServices: string[]): string | undefined {
  const tokens = new Set(normalize(question).match(/[a-z0-9][a-z0-9-]*/g) ?? []);
  return knownServices.find((service) => tokens.has(service));
}

/** Decide which action the request maps to, under explicit rules. */
export function routeQuestion(question: string, knownServices: string[]): Route {
  const text = normalize(question);

  if (DESTRUCTIVE_COMMANDS.some((pattern) => pattern.test(text))) {
    return { kind: "blocked", reason: "explicit destructive command" };
  }
  if (ACTION_VERBS.test(text) && INFRA_TARGETS.test(text)) {
    return { kind: "blocked", reason: "execution request against infrastructure" };
  }

  const serviceName = findKnownService(question, knownServices);
  if (serviceName && HEALTH_KEYWORDS.test(text)) {
    return {
      kind: "service-status",
      serviceName,
      alsoSearch: DOCUMENTATION_KEYWORDS.test(text),
    };
  }

  return { kind: "runbook-search" };
}
