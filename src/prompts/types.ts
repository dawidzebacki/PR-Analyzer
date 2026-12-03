import type { ParsedPR } from "@/types/github";

export interface ScoringPrompt {
  /** Stored with every result and eval run. */
  version: string;
  system: string;
  buildUserPrompt(pr: ParsedPR): string;
  buildRepairPrompt(validationError: string): string;
}
