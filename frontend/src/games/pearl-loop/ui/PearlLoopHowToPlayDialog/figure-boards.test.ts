import {
  inspectPearlLoopBoard,
  isPearlLoopSolved,
} from "@/games/pearl-loop/puzzle/rules";
import {
  blackFigures,
  createGoalFigure,
  goalThreadCount,
  loopFigures,
  type PearlLoopRuleFigure,
  whiteFigures,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-boards";

describe("createGoalFigure", () => {
  test("糸を全部引くと、本番の判定でクリアになること", () => {
    const { board, edgeStates } = createGoalFigure(goalThreadCount);

    const solved = isPearlLoopSolved(board, edgeStates);

    expect(solved).toBe(true);
  });

  test("途中の盤面には、渡した数だけ糸を引くこと", () => {
    const { edgeStates } = createGoalFigure(5);

    const threadCount = edgeStates.filter((state) => state === "thread").length;

    expect(threadCount).toBe(5);
  });
});

describe("ルールの例", () => {
  function listPearlStates({ board, edgeStates }: PearlLoopRuleFigure) {
    return inspectPearlLoopBoard(board, edgeStates).pearlStates.filter(
      (state) => state !== null,
    );
  }

  test.each([
    ["黒い真珠", blackFigures],
    ["白い真珠", whiteFigures],
  ])("%sの例が、決まりに合う姿と破った姿になっていること", (_, figures) => {
    const states = figures.map(listPearlStates);

    expect(states).toEqual([["satisfied"], ["broken"]]);
  });

  test("輪の例が、クリアの姿と、早く閉じた輪の姿になっていること", () => {
    const outcomes = loopFigures.map(({ board, edgeStates }) => ({
      solved: isPearlLoopSolved(board, edgeStates),
      reasons: inspectPearlLoopBoard(board, edgeStates).prematureLoops.map(
        ({ reason }) => reason,
      ),
    }));

    expect(outcomes).toEqual([
      { solved: true, reasons: [] },
      { solved: false, reasons: ["missed-pearl"] },
    ]);
  });
});
