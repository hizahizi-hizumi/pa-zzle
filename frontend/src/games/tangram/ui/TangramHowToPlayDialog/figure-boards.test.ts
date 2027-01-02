import { assessTangramDifficulty } from "@/games/tangram/difficulty";
import { analyzeTangramDifficulty } from "@/games/tangram/problem/difficulty-analysis";
import {
  getPlacedTangramPolygon,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import { toDecimalLength } from "@/games/tangram/puzzle/exact-length";
import { getDoubleArea, isSamePoint } from "@/games/tangram/puzzle/geometry";
import { parseTangramPoint } from "@/games/tangram/puzzle/notation";
import {
  TANGRAM_DOUBLE_AREA,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";
import {
  canPlaceTangramPiece,
  isTangramSolved,
} from "@/games/tangram/puzzle/rules";
import { performTangramAction } from "@/games/tangram/puzzle/transitions";
import {
  completionRuleExample,
  flipOperationExample,
  goalFigure,
  moveOperationExample,
  placementRuleExamples,
  placeOperationExample,
  returnOperationExample,
  type TangramHowToPlayExample,
  turnOperationExample,
} from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";

/** 7枚に足りないピースだけを出す例。 */
const partialExamples = [
  ...placementRuleExamples,
  turnOperationExample,
  flipOperationExample,
  placeOperationExample,
  moveOperationExample,
  returnOperationExample,
];

function perform({ board, state, action }: TangramHowToPlayExample) {
  return performTangramAction(board, state, action);
}

/** 置いたピースが、どれも本番で置ける所にあるか。 */
function areAllPlaceable(
  { board }: Pick<TangramHowToPlayExample, "board">,
  state: TangramState,
): boolean {
  return state.every(
    ({ position }, pieceIndex) =>
      position === null ||
      canPlaceTangramPiece(board, state, pieceIndex, position),
  );
}

describe("遊び方の影", () => {
  test("ゴールの影は、どのレベルの問題にも分類されないこと", () => {
    const { status } = assessTangramDifficulty(
      analyzeTangramDifficulty(goalFigure.board.outline),
    );

    expect(status).not.toBe("classified");
  });

  test("7枚を出さない例の影は、7枚では埋められないほど狭いこと", () => {
    const areas = partialExamples.map(({ board }) =>
      toDecimalLength(getDoubleArea(board.outline)),
    );

    expect(Math.max(...areas)).toBeLessThan(
      toDecimalLength(TANGRAM_DOUBLE_AREA),
    );
  });
});

describe("遊び方の盤面", () => {
  test("ゴールの盤面が、本番の判定で完成していること", () => {
    const solved = isTangramSolved(goalFigure.board, goalFigure.solution);

    expect(solved).toBe(true);
  });

  test("始めから置いてあるピースは、本番で置ける所にあること", () => {
    const placeable = [completionRuleExample, ...partialExamples].map(
      (example) => areAllPlaceable(example, example.state),
    );

    expect(placeable).not.toContain(false);
  });

  test("例に出すピースには、どれも手元に置き場所があること", () => {
    const withoutSlot = [completionRuleExample, ...partialExamples].flatMap(
      ({ state, handPieces }) =>
        [...tangramPieces.keys()].filter(
          (index) =>
            state[index]!.position !== null && !handPieces.includes(index),
        ),
    );

    expect(withoutSlot).toEqual([]);
  });

  const gapCases = [
    ["回す例で、手がかりのとおりに回した後", turnOperationExample, 2, "1r,0"],
    [
      "裏返す例で、手がかりのとおりに裏返した後",
      flipOperationExample,
      3,
      "3r,0",
    ],
  ] as const;

  test.each(gapCases)(
    "%sは、手元のピースが空いた所にそのまま入ること",
    (_, example, pieceIndex, notation) => {
      const turned = perform(example);

      const fitsBefore = canPlaceTangramPiece(
        example.board,
        example.state,
        pieceIndex,
        parseTangramPoint(notation),
      );
      const fitsAfter = canPlaceTangramPiece(
        example.board,
        turned,
        pieceIndex,
        parseTangramPoint(notation),
      );

      expect([fitsBefore, fitsAfter]).toEqual([false, true]);
    },
  );

  test("置き直す例では、影のどの角にも触れない縁の途中に落ち着くこと", () => {
    const { board, action } = moveOperationExample;
    const moved = perform(moveOperationExample);

    const corners = getPlacedTangramPolygon(moved, action.pieceIndex)!;
    const touching = corners.filter((corner) =>
      board.outline.some((target) => isSamePoint(corner, target)),
    );

    expect(moved).not.toBe(moveOperationExample.state);
    expect(touching).toEqual([]);
  });
});
