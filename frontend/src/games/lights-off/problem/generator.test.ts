import type { DifficultyLevel } from "@/games/difficulty";
import { listLightsOffNonSquareBoards } from "@/games/lights-off/problem/board-shapes";
import { toCellSet } from "@/games/lights-off/problem/generation/cell-set";
import {
  countChaseStarts,
  getLightsOffReadingBoard,
} from "@/games/lights-off/problem/generation/reading-board";
import { listRowChaseClears } from "@/games/lights-off/problem/generation/row-chase";
import {
  generateLightsOffCandidate,
  type LightsOffCandidateGroup,
  listLightsOffCandidateGroups,
} from "@/games/lights-off/problem/generator";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import { applyLightsOffPresses } from "@/games/lights-off/puzzle/rules";

function listAcceptedCandidates(
  group: LightsOffCandidateGroup,
  candidateCount = 60,
) {
  return Array.from({ length: candidateCount }, (_, index) => index).flatMap(
    (index) => {
      const result = generateLightsOffCandidate(group, index);
      return result.status === "accepted" ? [result] : [];
    },
  );
}

const board = { size: 6, holeCellIndices: [] };
const groups = [
  ["押すマスが4つの組", { spread: "every-edge", board, pressCount: 4 }],
  ["押すマスが5つの組", { spread: "every-edge", board, pressCount: 5 }],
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

  const shapedGroup = {
    spread: "two-chase-starts",
    board: listLightsOffNonSquareBoards("4")[0]!,
    pressCount: 7,
  } as const;

  test("四角でない盤の組は、どの向きから追っても、当てるマスが2つ以上要る候補だけを採ること", () => {
    const startCounts = listAcceptedCandidates(shapedGroup, 150).map(
      ({ solution }) =>
        countChaseStarts(
          getLightsOffReadingBoard(shapedGroup.board),
          listFlaggedLightsOffCells(solution),
        ),
    );

    expect(startCounts.length).toBeGreaterThan(0);
    expect(Math.min(...startCounts)).toBeGreaterThanOrEqual(2);
  });

  test.each(groups)(
    "%sで、どの辺から追っても1回では消えない候補だけを採ること",
    (_, group) => {
      const clears = listAcceptedCandidates(group).flatMap(({ solution }) =>
        listRowChaseClears(
          board.size,
          toCellSet(
            listFlaggedLightsOffCells(
              applyLightsOffPresses(
                board,
                solution.map(() => false),
                solution,
              ),
            ),
          ),
        ),
      );

      expect(new Set(clears)).toEqual(new Set([false]));
    },
  );
});

describe("listLightsOffCandidateGroups", () => {
  const cases = [
    ["1", "every-edge", ["5-4", "5-5", "6-4", "6-5"]],
    [
      "5",
      "two-chase-starts",
      ["6-6", "6-7", "6-8", "7-6", "7-7", "7-8", "7-6", "7-7", "7-8"],
    ],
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
        listed.map(
          ({ board: { size }, pressCount }) => `${size}-${pressCount}`,
        ),
      ).toEqual(expected);
      expect(new Set(listed.map((group) => group.spread))).toEqual(
        new Set([spread]),
      );
    },
  );
});
