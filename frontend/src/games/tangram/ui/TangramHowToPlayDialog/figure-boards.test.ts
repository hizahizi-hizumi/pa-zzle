import { assessTangramDifficulty } from "@/games/tangram/difficulty";
import { analyzeTangramDifficulty } from "@/games/tangram/problem/difficulty-analysis";
import type { TangramState } from "@/games/tangram/puzzle/board";
import { toDecimalLength } from "@/games/tangram/puzzle/exact-length";
import { getDoubleArea } from "@/games/tangram/puzzle/geometry";
import { findTangramLanding } from "@/games/tangram/puzzle/landing";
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
  insideRuleExamples,
  moveOperationExample,
  overlapRuleExamples,
  placeOperationExample,
  returnOperationExample,
  snapOperationExamples,
  type TangramHowToPlayExample,
  turnOperationExample,
} from "@/games/tangram/ui/TangramHowToPlayDialog/figure-boards";

/** 7枚に足りないピースだけを出す例。 */
const partialExamples = [
  ...insideRuleExamples,
  ...overlapRuleExamples,
  turnOperationExample,
  flipOperationExample,
  placeOperationExample,
  ...snapOperationExamples,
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

  const unplaceableCases = [
    ["影から必ずはみ出す例", insideRuleExamples[1]],
    ["ほかのピースに必ず重なる例", overlapRuleExamples[1]],
  ] as const;

  test.each(unplaceableCases)(
    "%sでは、どの向きのピースをどこで離しても、本番でも落ち着く所が無いこと",
    (_, { board, state, action: { pieceIndex } }) => {
      const centers = Array.from({ length: 13 * 9 }, (_, index) => ({
        x: (index % 13) * 0.25,
        y: Math.floor(index / 13) * 0.25 - 0.25,
      }));

      const landings = Array.from({ length: 8 }, (_, turn) =>
        state.with(pieceIndex, { turn, flipped: false, position: null }),
      ).flatMap((turned) =>
        centers.map((center) =>
          findTangramLanding(board, turned, pieceIndex, center),
        ),
      );

      expect(new Set(landings)).toEqual(new Set([null]));
    },
  );
});
