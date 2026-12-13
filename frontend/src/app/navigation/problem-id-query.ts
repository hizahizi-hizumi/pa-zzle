import { useSearchParams } from "react-router";
import type { ProblemId } from "@/games/problem-id";

export function createProblemIdSearch(problemId: ProblemId): string {
  return `?${new URLSearchParams({ problem: problemId })}`;
}

export function useRequestedProblemId(): ProblemId | null {
  const [params] = useSearchParams();
  return params.get("problem");
}
