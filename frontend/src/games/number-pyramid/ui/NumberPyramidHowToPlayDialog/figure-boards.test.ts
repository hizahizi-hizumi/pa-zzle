import { listNumberPyramidAnswers } from "@/games/number-pyramid/problem/generation/solver";
import { getNumberPyramidSessionBoard } from "@/games/number-pyramid/session/session";
import {
  correctionFlows,
  goalFrames,
  groupedCorrectionFlows,
  type NumberPyramidCorrectionFlow,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/figure-boards";

/** 入っている数を、下の段から順に読む。 */
function readFlow({ frames }: NumberPyramidCorrectionFlow) {
  return {
    cells: frames.map((frame) =>
      getNumberPyramidSessionBoard(frame).cells.filter(
        (value) => value !== null,
      ),
    ),
    count: frames.at(-1)?.corrections.count,
  };
}

describe("goalFrames", () => {
  test("答えが1つの問題を、本番のクリアの判定まで解くこと", () => {
    const statuses = goalFrames.map(({ status }) => status);
    const answers = listNumberPyramidAnswers(goalFrames[0]!.problem.clues, 2);

    expect(answers).toHaveLength(1);
    expect(statuses).toEqual([
      "playing",
      "playing",
      "playing",
      "playing",
      "cleared",
    ]);
  });
});

describe("correctionFlows", () => {
  test("同じ始まりの盤面から同じ姿で終え、ほかのマスを選んだ後で変えたときだけ1回と数えること", () => {
    const shown = correctionFlows.map(readFlow);

    expect(shown).toEqual([
      { cells: [[], [2], [3]], count: 1 },
      { cells: [[], [2], [3]], count: 0 },
    ]);
  });

  test("途中の姿で、ほかのマスを選んだかが分かれること", () => {
    const selected = correctionFlows.map(
      ({ frames }) => frames[1]?.selectedCellIndex,
    );

    expect(selected).toEqual([1, 0]);
  });
});

describe("groupedCorrectionFlows", () => {
  test("別々のマスを続けて変えると1回、その後で同じマスをまた変えると2回と数えること", () => {
    const shown = groupedCorrectionFlows.map(readFlow);

    expect(shown).toEqual([
      {
        cells: [
          [2, 9],
          [3, 9],
          [3, 8],
        ],
        count: 1,
      },
      {
        cells: [
          [2, 9],
          [3, 8],
          [4, 8],
        ],
        count: 2,
      },
    ]);
  });
});
