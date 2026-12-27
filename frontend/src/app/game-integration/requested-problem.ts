import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { useMemo } from "react";

export function useRequestedProblem<Difficulty extends string, Problem>(
  selectProblemById: (
    difficulty: Difficulty,
    problemId: ProblemId,
  ) => Problem | null,
  difficulty: Difficulty,
  problemId: ProblemId,
): Problem {
  // 盤面を種から作り直すゲームでは復元が操作を止めるほど長いので、経過時間や操作で描き直すたびには復元しない。
  return useMemo(() => {
    const problem = selectProblemById(difficulty, problemId);
    if (problem === null) throw new Error("指定された問題を復元できません");
    return problem;
  }, [selectProblemById, difficulty, problemId]);
}
