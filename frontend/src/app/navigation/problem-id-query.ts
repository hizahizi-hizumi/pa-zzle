import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useSearchParams } from "react-router";

export function createProblemIdSearch(problemId: ProblemId): string {
  return `?${new URLSearchParams({ problem: problemId })}`;
}

export function useRequestedProblemId(): ProblemId | null {
  const [params] = useSearchParams();
  return params.get("problem");
}
