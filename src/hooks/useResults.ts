"use client";

import { useQuery } from "@tanstack/react-query";
import { EXAMPLE_RESULT_ID } from "@/constants";
import exampleReport from "@/data/exampleReport.json";
import { readResult } from "@/lib/resultsStorage";
import { repoAnalysisSchema } from "@/schemas";
import type { ApiResponse } from "@/types/api";
import type { RepoAnalysis } from "@/types/scoring";

export class ResultsError extends Error {
  code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = "ResultsError";
    this.code = code;
  }
}

async function fetchResults(id: string): Promise<RepoAnalysis> {
  if (id === EXAMPLE_RESULT_ID) return repoAnalysisSchema.parse(exampleReport);

  const cached = readResult(id);
  if (cached) return cached;

  const res = await fetch(`/api/results/${encodeURIComponent(id)}`);
  const json: ApiResponse<RepoAnalysis> = await res.json();

  if (!json.success) {
    throw new ResultsError(json.error, json.code ?? "INTERNAL_ERROR");
  }

  return json.data;
}

interface UseResultsOptions {
  id: string | null;
}

export function useResults({ id }: UseResultsOptions) {
  return useQuery({
    queryKey: ["results", id],
    queryFn: () => fetchResults(id!),
    enabled: !!id,
  });
}
