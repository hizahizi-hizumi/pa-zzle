import type { DifficultyLevel } from "@/games/difficulty";
import { toCellSet } from "@/games/lights-off/problem/generation/cell-set";
import { listRowChaseClears } from "@/games/lights-off/problem/generation/row-chase";
import {
  generateLightsOffCandidate,
  type LightsOffCandidateGroup,
  listLightsOffCandidateGroups,
} from "@/games/lights-off/problem/generator";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";

const candidateIndices = Array.from({ length: 60 }, (_, index) => index);

function listAcceptedCandidates(group: LightsOffCandidateGroup) {
  return candidateIndices.flatMap((index) => {
    const result = generateLightsOffCandidate(group, index);
    return result.status === "accepted" ? [result] : [];
  });
}

const groups = [
  ["どこにでも置く組", { spread: "anywhere", size: 6, pressCount: 4 }],
  ["4つの辺に置く組", { spread: "every-edge", size: 6, pressCount: 5 }],
] as const;

describe("generateLightsOffCandidate", () => {
  test.each(groups)("%sで、同じ候補番号から同じ結果を返すこと", (_, group) => {
    const [first, second] = [0, 1].map(() => listAcceptedCandidates(group));

    expect(second).toEqual(first);
  });

  test.each(groups)(
    "%sで採った候補の答えが、指定した数のマスを押すこと",
    (_, group) => {
      const pressCounts = listAcceptedCandidates(group).map(
        ({ solution }) => listFlaggedLightsOffCells(solution).length,
      );

      expect(new Set(pressCounts)).toEqual(new Set([group.pressCount]));
    },
  );

  const chases = [
    ["どこにでも置く組は、上の段から", groups[0][1], 1],
    ["4つの辺に置く組は、どの辺から", groups[1][1], 8],
  ] as const;

  test.each(chases)(
    "%s追っても1回では消えない候補だけを採ること",
    (_, group, orientationCount) => {
      const board = { size: group.size };
      const clears = listAcceptedCandidates(group).flatMap(({ solution }) =>
        listRowChaseClears(
          group.size,
          toCellSet(
            listFlaggedLightsOffCells(
              applyLightsOffPresses(
                board,
                solution.map(() => false),
                solution,
              ),
            ),
          ),
        ).slice(0, orientationCount),
      );

      expect(new Set(clears)).toEqual(new Set([false]));
    },
  );
});

describe("listLightsOffCandidateGroups", () => {
  const cases = [
    ["1", "anywhere", ["5-3", "5-4", "5-5", "6-3", "6-4", "6-5"]],
    ["2", "every-edge", ["5-4", "5-5", "6-4", "6-5"]],
  ] as const satisfies readonly (readonly [
    DifficultyLevel,
    LightsOffCandidateGroup["spread"],
    readonly string[],
  ])[];

  test.each(cases)(
    "レベル %s の範囲にある、大きさと押す数の組を全部、%s で返すこと",
    (difficulty, spread, expected) => {
      const listed = listLightsOffCandidateGroups(difficulty);

      expect(
        listed.map(({ size, pressCount }) => `${size}-${pressCount}`),
      ).toEqual(expected);
      expect(new Set(listed.map((group) => group.spread))).toEqual(
        new Set([spread]),
      );
    },
  );
});
