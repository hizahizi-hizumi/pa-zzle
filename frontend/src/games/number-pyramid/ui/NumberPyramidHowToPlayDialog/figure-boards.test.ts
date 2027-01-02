import { listNumberPyramidAnswers } from "@/games/number-pyramid/problem/generation/solver";
import { getNumberPyramidSessionBoard } from "@/games/number-pyramid/session/session";
import {
  correctionFlows,
  goalFrames,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/figure-boards";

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
    const shown = correctionFlows.map(({ frames, correctionCount }) => ({
      cells: frames.map(
        (frame) => getNumberPyramidSessionBoard(frame).cells[0],
      ),
      correctionCount,
    }));

    expect(shown).toEqual([
      { cells: [null, 2, 3], correctionCount: 1 },
      { cells: [null, 2, 3], correctionCount: 0 },
    ]);
  });

  test("途中の姿で、ほかのマスを選んだかが分かれること", () => {
    const selected = correctionFlows.map(
      ({ frames }) => frames[1]?.selectedCellIndex,
    );

    expect(selected).toEqual([1, 0]);
  });
});
