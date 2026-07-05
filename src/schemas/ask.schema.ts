/**
 * Request/response contracts for POST /api/v1/ask.
 */

import { z } from "zod";

export const askSchema = z
  .object({
    question: z
      .string()
      .min(5, "question must have at least 5 characters")
      .max(500, "question must have at most 500 characters"),
  })
  .strict();

export type AskRequest = z.infer<typeof askSchema>;

export interface SourceRef {
  document: string;
  section: string;
}

export type Confidence = "high" | "medium" | "low";

export interface AskResponse {
  answer: string;
  sources: SourceRef[];
  toolsUsed: string[];
  confidence: Confidence;
  recommendedAction: string;
  requestId: string;
}
