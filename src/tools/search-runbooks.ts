/**
 * search_runbooks tool — deterministic local retrieval over the runbook corpus.
 *
 * First-version RAG per the project plan: markdown files are loaded at startup,
 * split into H2 sections, and ranked by term frequency with a boost for matches
 * in the document name and section title. A small Portuguese→English alias map
 * lets Portuguese questions retrieve the English runbooks. No network, no
 * embeddings — transparent and fully testable.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface RunbookSection {
  document: string;
  section: string;
  content: string;
}

export interface SearchHit extends RunbookSection {
  score: number;
}

const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "is",
  "are",
  "to",
  "of",
  "for",
  "in",
  "on",
  "and",
  "or",
  "what",
  "which",
  "should",
  "be",
  "done",
  "with",
  "o",
  "os",
  "as",
  "um",
  "uma",
  "de",
  "da",
  "do",
  "para",
  "em",
  "que",
  "qual",
  "quais",
  "como",
  "ser",
  "feitas",
  "devem",
  "e",
  "esta",
  "estao",
]);

/** Portuguese → English aliases so PT questions match the EN corpus. */
const ALIASES: Record<string, string> = {
  procedimento: "procedure",
  aplicacao: "application",
  reversao: "rollback",
  investigar: "investigate",
  aumento: "high",
  latencia: "latency",
  erro: "error",
  erros: "errors",
  elevado: "elevated",
  servico: "service",
  saudavel: "healthy",
  saude: "health",
  implantacao: "deployment",
  verificacoes: "checks",
  antes: "before",
  producao: "production",
  mudanca: "change",
  mudancas: "changes",
  falha: "failure",
  falhas: "failures",
};

function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function tokenize(text: string): string[] {
  const raw = stripAccents(text.toLowerCase()).match(/[a-z0-9][a-z0-9-]*/g) ?? [];
  return raw.filter((token) => !STOPWORDS.has(token)).map((token) => ALIASES[token] ?? token);
}

/** Load every runbook in `dir` and split it into per-H2 sections. */
export function loadRunbooks(dir: string): RunbookSection[] {
  const sections: RunbookSection[] = [];
  for (const file of readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()) {
    const lines = readFileSync(join(dir, file), "utf-8").split("\n");
    let title = file;
    let section = "Overview";
    let buffer: string[] = [];
    const flush = () => {
      const content = buffer.join("\n").trim();
      if (content) sections.push({ document: file, section, content });
      buffer = [];
    };
    for (const line of lines) {
      if (line.startsWith("# ")) {
        title = line.slice(2).trim();
      } else if (line.startsWith("## ")) {
        flush();
        section = line.slice(3).trim();
      } else {
        buffer.push(line);
      }
    }
    flush();
    // Make the document title searchable from every one of its sections.
    for (const entry of sections) {
      if (entry.document === file && !entry.content.includes(title)) {
        entry.content = `${title}\n${entry.content}`;
      }
    }
  }
  return sections;
}

function scoreSection(queryTokens: string[], entry: RunbookSection): number {
  const bodyTokens = tokenize(entry.content);
  const titleTokens = new Set(tokenize(`${entry.document} ${entry.section}`));
  const counts = new Map<string, number>();
  for (const token of bodyTokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  let score = 0;
  for (const token of new Set(queryTokens)) {
    score += counts.get(token) ?? 0;
    if (titleTokens.has(token)) score += 3;
  }
  return score;
}

/** Rank sections against the question and return the best matches. */
export function searchRunbooks(
  sections: RunbookSection[],
  question: string,
  limit = 3,
): SearchHit[] {
  const queryTokens = tokenize(question);
  return sections
    .map((entry) => ({ ...entry, score: scoreSection(queryTokens, entry) }))
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.document.localeCompare(b.document))
    .slice(0, limit);
}
