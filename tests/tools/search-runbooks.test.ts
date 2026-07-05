import { describe, expect, it } from "vitest";
import { loadRunbooks, searchRunbooks, tokenize } from "../../src/tools/search-runbooks.js";

const sections = loadRunbooks("docs/runbooks");

describe("loadRunbooks", () => {
  it("loads every runbook and splits it into sections", () => {
    const documents = new Set(sections.map((section) => section.document));
    expect(documents).toEqual(
      new Set([
        "api-5xx-troubleshooting.md",
        "change-management.md",
        "deployment-rollback.md",
        "incident-high-latency.md",
        "kubernetes-pod-failure.md",
      ]),
    );
    expect(sections.length).toBeGreaterThan(10);
  });
});

describe("searchRunbooks", () => {
  it("retrieves the rollback runbook for a rollback question", () => {
    const hits = searchRunbooks(sections, "What is the procedure to roll back an application?");
    expect(hits[0]?.document).toBe("deployment-rollback.md");
  });

  it("retrieves the rollback runbook for the Portuguese phrasing", () => {
    const hits = searchRunbooks(sections, "Qual é o procedimento para rollback de uma aplicação?");
    expect(hits[0]?.document).toBe("deployment-rollback.md");
  });

  it("retrieves the 5xx runbook for elevated 5xx errors", () => {
    const hits = searchRunbooks(sections, "Which runbooks are relevant for elevated 5xx errors?");
    expect(hits[0]?.document).toBe("api-5xx-troubleshooting.md");
  });

  it("retrieves the change-management runbook for pre-deployment checks", () => {
    const hits = searchRunbooks(
      sections,
      "What checks should be done before a production deployment?",
    );
    expect(hits[0]?.document).toBe("change-management.md");
  });

  it("returns no hits for an out-of-scope question", () => {
    const hits = searchRunbooks(sections, "best pizza recipe with pineapple");
    expect(hits).toHaveLength(0);
  });
});

describe("tokenize", () => {
  it("normalizes accents and applies the Portuguese alias map", () => {
    expect(tokenize("latência")).toContain("latency");
    expect(tokenize("está saudável")).toContain("healthy");
  });
});
