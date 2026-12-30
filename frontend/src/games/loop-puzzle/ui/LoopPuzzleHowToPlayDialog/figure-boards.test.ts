import { getLoopPuzzleNeighborDot } from "@/games/loop-puzzle/puzzle/grid";
import {
  inspectLoopPuzzleBoard,
  isLoopPuzzleSolved,
} from "@/games/loop-puzzle/puzzle/rules";
import { getNextLoopPuzzleEdgeState } from "@/games/loop-puzzle/puzzle/transitions";
import {
  alternationFigure,
  createAlternationFrame,
  createGoalFigure,
  goalLineCount,
  secondaryAlternationFigure,
  splitFigure,
  traceDots,
  traceExample,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";

describe("createGoalFigure", () => {
  test("線を全部引くと、本番の判定でクリアになること", () => {
    const { board, edgeStates } = createGoalFigure(goalLineCount);

    const solved = isLoopPuzzleSolved(board, edgeStates);

    expect(solved).toBe(true);
  });

  test("途中の盤面には、渡した数だけ線を引くこと", () => {
    const { edgeStates } = createGoalFigure(5);

    const lineCount = edgeStates.filter((state) => state === "line").length;

    expect(lineCount).toBe(5);
  });
});

describe("押すたびに入れ替わる2つの姿の図", () => {
  test.each([
    ["押したとき", alternationFigure],
    ["右クリックしたとき", secondaryAlternationFigure],
  ])(
    "%s の2つの姿が、本番の変わり方と一致すること",
    (_, { button, states }) => {
      const nextStates = states.map((state) =>
        getNextLoopPuzzleEdgeState(state, button),
      );

      expect(nextStates).toEqual([...states.slice(1), states[0]]);
    },
  );
});

describe("createAlternationFrame", () => {
  test.each(alternationFigure.states)(
    "上の辺だけを、渡した姿 %s にすること",
    (state) => {
      const { edgeStates } = createAlternationFrame(state);

      expect(edgeStates).toEqual([state, null, null, null]);
    },
  );
});

describe("splitFigure", () => {
  test("本番で、輪が分かれている知らせが出る盤面であること", () => {
    const { splitIntoLoops } = inspectLoopPuzzleBoard(
      splitFigure.board,
      splitFigure.edgeStates,
    );

    expect(splitIntoLoops).toBe(true);
  });
});

describe("traceDots", () => {
  test("隣どうしの点が順に並んでいること", () => {
    const directions = ["up", "right", "down", "left"] as const;

    const adjacent = traceDots
      .slice(1)
      .every((dot, order) =>
        directions.some(
          (direction) =>
            getLoopPuzzleNeighborDot(
              traceExample.board,
              traceDots[order] ?? dot,
              direction,
            ) === dot,
        ),
      );

    expect(adjacent).toBe(true);
  });
});
