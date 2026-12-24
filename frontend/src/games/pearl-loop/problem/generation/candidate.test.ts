import {
  type CandidateRejection,
  createCandidate,
} from "@/games/pearl-loop/problem/generation/candidate";
import {
  findCandidateConditions,
  type PearlRemovalCheck,
} from "@/games/pearl-loop/problem/generation/candidate-stream";
import { listEdges } from "@/games/pearl-loop/problem/generation/edge-set";
import researchCases from "@/games/pearl-loop/problem/generation/research-candidate-cases.json";
import { parseResearchThreads } from "@/games/pearl-loop/problem/generation/research-notation.test-support";
import { formatPearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { createProblemSeededRandom } from "@/games/problem-seed";

const researchReasons = {
  "unsettled-loop": "unsettled",
  "loop-away-from-side": "narrow-loop",
  "missing-pearl-color": "one-colour",
  "unreadable-with-every-pearl": "criterion",
} as const satisfies Record<CandidateRejection, string>;

const researchChecks = {
  basic: "B",
  loop: "R",
  pair: "M",
  "loop-and-pair": "RM",
  "pearl-lookahead": "P2",
  "deep-lookahead": "RM4",
} as const satisfies Record<PearlRemovalCheck, string>;

function getConditions(candidateNumber: number) {
  const conditions = findCandidateConditions(candidateNumber);
  if (conditions === null) {
    throw new Error(`候補番号 ${candidateNumber} の生成条件が無い`);
  }
  return conditions;
}

describe("findCandidateConditions", () => {
  test("候補番号から、調査コードと同じ生成条件を決めること", () => {
    const conditions = researchCases.cases.map(({ seed }) => {
      const { check, keptPearlRatio, insideShare } = getConditions(seed);
      return {
        crit: researchChecks[check],
        density: keptPearlRatio,
        share: insideShare,
      };
    });

    expect(conditions).toEqual(
      researchCases.cases.map(({ crit, density, share }) => ({
        crit,
        density,
        share,
      })),
    );
  });

  test("どのレベルの番号でもなければ null を返すこと", () => {
    const conditions = [9_999_999, 60_000_000].map(findCandidateConditions);

    expect(conditions).toEqual([null, null]);
  });
});

describe("createCandidate", () => {
  test.each(researchCases.cases)(
    "製品の乱数列から、同じ候補を同じ手間で作ること（候補番号 $seed）",
    ({ seed, why, steps, rows, sol }) => {
      const conditions = getConditions(seed);

      const candidate = createCandidate(
        conditions,
        createProblemSeededRandom(`pearl-loop:${seed}`),
      );

      expect(
        candidate.status === "rejected"
          ? { why: researchReasons[candidate.reason] }
          : {
              why: "ok",
              steps: candidate.settlingStepCount,
              rows: formatPearlLoopBoard(candidate.board),
              solution: listEdges(candidate.solution),
            },
      ).toEqual(
        why === "ok"
          ? {
              why,
              steps,
              rows,
              solution: listEdges(
                parseResearchThreads(conditions.grid, sol ?? "0"),
              ),
            }
          : { why },
      );
    },
  );
});
