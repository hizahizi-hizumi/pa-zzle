import { countShikakuSolutions } from "@/games/shikaku/problem/generation/exact-solver";
import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import {
  areSameShikakuRectangles,
  createShikakuRectangleBetweenCells,
  doShikakuRectanglesOverlap,
  listShikakuRectangleCellIndices,
} from "@/games/shikaku/puzzle/board";
import {
  isShikakuRectangleFitting,
  isShikakuSolved,
} from "@/games/shikaku/puzzle/rules";
import {
  goalBoard,
  goalRectangles,
  goalStates,
  placementExamples,
  placementSolution,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";

function countSolutions(board: typeof goalBoard): number {
  return countShikakuSolutions(createShikakuReadingBoard(board)).solutionCount;
}

describe("ゴールの盤面", () => {
  test("答えが1つだけで、最後の姿が余りなく切り分けた盤面になること", () => {
    const solved = isShikakuSolved(goalBoard, goalStates.at(-1) ?? []);

    expect(solved).toBe(true);
    expect(countSolutions(goalBoard)).toBe(1);
  });

  test("どの四角も、それまでに引いた四角を除くと、置き方が1つに決まること", () => {
    const cellIndices = goalBoard.clues.map((_, cellIndex) => cellIndex);
    const placements = cellIndices.flatMap((start) =>
      cellIndices.flatMap((end) => {
        const rectangle = createShikakuRectangleBetweenCells(
          goalBoard,
          start,
          end,
        );
        const isCanonical =
          start === rectangle.top * goalBoard.columns + rectangle.left &&
          end >= start &&
          end % goalBoard.columns >= start % goalBoard.columns;
        return isCanonical && isShikakuRectangleFitting(goalBoard, rectangle)
          ? [rectangle]
          : [];
      }),
    );

    const decidedPlacements = goalRectangles.map((rectangle, index) => {
      const drawn = goalRectangles.slice(0, index);
      const clueCell = listShikakuRectangleCellIndices(
        goalBoard,
        rectangle,
      ).find((cellIndex) => goalBoard.clues[cellIndex] !== null);
      return placements.filter(
        (placement) =>
          listShikakuRectangleCellIndices(goalBoard, placement).includes(
            clueCell ?? -1,
          ) &&
          !drawn.some((other) => doShikakuRectanglesOverlap(other, placement)),
      );
    });

    expect(decidedPlacements).toEqual(
      goalRectangles.map((rectangle) => [rectangle]),
    );
  });
});

describe("placementSolution", () => {
  const { board } = placementExamples[0];

  test("例の盤面の1つだけの答えで、できない形の四角は数字とマスの数が合っていてもそこに無いこと", () => {
    const [misplaced] = placementExamples[1].drawn;

    const isFitting =
      misplaced !== undefined && isShikakuRectangleFitting(board, misplaced);

    expect(isFitting).toBe(true);
    expect(
      placementSolution.some(
        (rectangle) =>
          misplaced !== undefined &&
          areSameShikakuRectangles(rectangle, misplaced),
      ),
    ).toBe(false);
    expect(isShikakuSolved(board, placementSolution)).toBe(true);
    expect(countSolutions(board)).toBe(1);
  });
});
