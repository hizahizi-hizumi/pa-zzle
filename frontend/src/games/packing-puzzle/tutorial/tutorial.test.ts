import type { PackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import {
  canPlacePackingPuzzlePiece,
  getPackingPuzzlePieceShape,
  isPackingPuzzleSolved,
  listPackingPuzzleCoveredCells,
} from "@/games/packing-puzzle/puzzle/rules";
import {
  _private,
  getPackingPuzzleTutorialProgressRatio,
  isPackingPuzzleTutorialOffStepDrop,
  listPackingPuzzleTutorialTargetCells,
  type PackingPuzzleTutorialAction,
  type PackingPuzzleTutorialRuleId,
  packingPuzzleTutorial,
  packingPuzzleTutorialBoard,
} from "@/games/packing-puzzle/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  PackingPuzzleTutorialRuleId,
  PackingPuzzleState
>;

const {
  solution,
  largePieceIndex,
  forkedPieceIndex,
  hookedPieceIndex,
  squarePieceIndex,
} = _private;

function listSolvingActions(pieceIndex: number): PackingPuzzleTutorialAction[] {
  const { rotation, position } = solution[pieceIndex]!;
  return [
    ...Array.from({ length: rotation }, () => ({
      type: "tap" as const,
      pieceIndex,
    })),
    { type: "drop", pieceIndex, position: position! },
  ];
}

function performAll(
  progress: Progress,
  actions: readonly PackingPuzzleTutorialAction[],
): Progress {
  return actions.reduce(
    (current, action) =>
      performTutorialAction(packingPuzzleTutorial, current, action),
    progress,
  );
}

const firstStep = finishTutorialIntro(startTutorial(packingPuzzleTutorial));
const rotateStep = performAll(firstStep, listSolvingActions(squarePieceIndex));
const hookStep = performAll(
  rotateStep,
  listSolvingActions(hookedPieceIndex).slice(0, 1),
);
const searchStep = performAll(
  hookStep,
  listSolvingActions(hookedPieceIndex).slice(1),
);
const freePlay = performAll(searchStep, listSolvingActions(forkedPieceIndex));

function getMessage(progress: Progress) {
  return getTutorialMessage(packingPuzzleTutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

describe("packingPuzzleTutorial", () => {
  test("ゴールの盤面が完成した盤面であること", () => {
    const solved = isPackingPuzzleSolved(
      packingPuzzleTutorialBoard,
      packingPuzzleTutorial.goal(),
    );

    expect(solved).toBe(true);
  });

  test("手順の操作だけで、手順を1つずつ終えて手を離すこと", () => {
    const stepIndices = [
      firstStep,
      rotateStep,
      hookStep,
      searchStep,
      freePlay,
    ].map(({ stepIndex }) => stepIndex);

    expect(stepIndices).toEqual([0, 1, 2, 3, 4]);
    expect(getMessage(freePlay)).toBe(packingPuzzleTutorial.freePlay);
  });

  test("手を離した後に残りのピースを入れると、解き終えること", () => {
    const { phase } = performAll(freePlay, listSolvingActions(largePieceIndex));

    expect(phase).toBe("solved");
  });

  test("手順のピースと違うピースの操作は受け付けないこと", () => {
    const progress = performAll(firstStep, [
      { type: "tap", pieceIndex: largePieceIndex },
    ]);

    expect(progress).toBe(firstStep);
  });

  test("置き終えたピースは、手順の間は手元へ戻させないこと", () => {
    const progress = performAll(searchStep, [
      { type: "tap", pieceIndex: hookedPieceIndex },
    ]);

    expect(progress).toBe(searchStep);
  });

  const rejectedDrop = {
    type: "drop",
    pieceIndex: squarePieceIndex,
    position: { row: 2, column: 1 },
  } as const;

  test("穴に重なる所で離すと、置けないことを言うこと", () => {
    const progress = performAll(firstStep, [rejectedDrop]);

    expect(progress.violated).toBe(true);
    expect(getMessage(progress).headline).toBe(
      "重なる所やはみ出す所には\n置けません",
    );
  });

  test("枠の外で離しただけでは、置けないことを言わないこと", () => {
    const progress = performAll(firstStep, [
      { ...rejectedDrop, position: { row: 9, column: 0 } },
    ]);

    expect(progress).toBe(firstStep);
  });
});

describe("isPackingPuzzleTutorialOffStepDrop", () => {
  const largePieceTurned = performAll(
    searchStep,
    listSolvingActions(largePieceIndex).slice(0, -1),
  );
  const largePieceDrop = listSolvingActions(largePieceIndex).at(-1)!;

  test("くぼみより先にほかの所を埋める置き方を、外れた手とみなして置かせないこと", () => {
    const offStep = isPackingPuzzleTutorialOffStepDrop(
      getTutorialSituation(packingPuzzleTutorial, largePieceTurned),
      largePieceTurned.boardState,
      largePieceDrop,
    );
    const progress = performAll(largePieceTurned, [largePieceDrop]);

    expect(offStep).toBe(true);
    expect(progress).toBe(largePieceTurned);
  });
});

describe("くぼみに入るピースを探させる手順", () => {
  const notch = { row: 1, column: 4 };

  test("くぼみを埋める置き方が、残りのピースのうち手順のピースの1通りだけであること", () => {
    const { frame } = packingPuzzleTutorialBoard;
    const placements = [largePieceIndex, forkedPieceIndex].flatMap(
      (pieceIndex) =>
        [0, 1, 2, 3].flatMap((rotation) =>
          frame.openCells.flatMap((_, index) => {
            const position = {
              row: Math.floor(index / frame.columnCount),
              column: index % frame.columnCount,
            };
            const state = searchStep.boardState.with(pieceIndex, {
              rotation,
              position: null,
            });
            const coversNotch = listPackingPuzzleCoveredCells(
              getPackingPuzzlePieceShape(
                packingPuzzleTutorialBoard,
                state,
                pieceIndex,
              ),
              position,
            ).some(
              ({ row, column }) => row === notch.row && column === notch.column,
            );
            return coversNotch &&
              canPlacePackingPuzzlePiece(
                packingPuzzleTutorialBoard,
                state,
                pieceIndex,
                position,
              )
              ? [{ pieceIndex, rotation, position }]
              : [];
          }),
        ),
    );

    expect(placements).toEqual([
      { pieceIndex: forkedPieceIndex, ...solution[forkedPieceIndex] },
    ]);
  });
});

describe("listPackingPuzzleTutorialTargetCells", () => {
  const cases = [
    ["運ぶ手順", firstStep, 4],
    ["回す手順", rotateStep, 0],
    ["置く所を探させる手順", searchStep, 0],
    ["手を離した後", freePlay, 0],
  ] as const;

  test.each(cases)(
    "%sで印を付けるマスの数を決めること",
    (_, progress, expected) => {
      const cells = listPackingPuzzleTutorialTargetCells(
        getTutorialSituation(packingPuzzleTutorial, progress),
      );

      expect(cells).toHaveLength(expected);
    },
  );
});

describe("getPackingPuzzleTutorialProgressRatio", () => {
  test("答えの所に入ったピースの割合を返すこと", () => {
    const ratio = getPackingPuzzleTutorialProgressRatio(searchStep.boardState);

    expect(ratio).toBe(0.5);
  });
});
