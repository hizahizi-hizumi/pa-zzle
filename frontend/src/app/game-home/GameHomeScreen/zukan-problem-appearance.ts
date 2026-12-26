import { formatZukanNumber } from "@/features/zukan/ui/zukan-number-format";
import { zukanProblemStatusLabels } from "@/features/zukan/ui/zukan-problem-status-appearance";
import {
  getZukanProblemStatus,
  type ZukanProblem,
} from "@/features/zukan/zukan-collection";
import type { ZukanProblemChange } from "@/features/zukan/zukan-last-viewed";
import { getDifficultyLabel } from "@/games/difficulty";

const zukanProblemChangeLabels: Record<ZukanProblemChange["kind"], string> = {
  "newly-solved": "前回から新しく解いた",
  raised: "前回から段階が上がった",
};

export function describeZukanProblem(
  problem: ZukanProblem,
  digitCount: number,
  change: ZukanProblemChange | null = null,
): string {
  const heading = `${formatZukanNumber(problem.number, digitCount)} ${getDifficultyLabel(problem.difficulty)}`;
  const status =
    problem.kind === "solved"
      ? `最高スコア${problem.bestScore}点`
      : zukanProblemStatusLabels[getZukanProblemStatus(problem)];
  return change === null
    ? `${heading} ${status}`
    : `${heading} ${status} ${zukanProblemChangeLabels[change.kind]}`;
}
