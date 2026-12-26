import type { PackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import { isPackingPuzzleSolved } from "@/games/packing-puzzle/puzzle/rules";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import {
  _private,
  describePackingPuzzleTutorialOffStep,
  findPackingPuzzleTutorialHint,
  getPackingPuzzleTutorialProgressRatio,
  guidePackingPuzzleTutorialStep,
  type PackingPuzzleTutorialAction,
  type PackingPuzzleTutorialBoardState,
  type PackingPuzzleTutorialRuleId,
  packingPuzzleTutorial,
  packingPuzzleTutorialBoard,
} from "@/games/packing-puzzle/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  PackingPuzzleTutorialRuleId,
  PackingPuzzleTutorialBoardState
>;

const {
  solution,
  longPieceIndex,
  turnedPieceIndex,
  squarePieceIndex,
  longNotch,
  listPlacementsOnCell,
  findNotch,
  findSmallGap,
} = _private;
const lastPieceIndexes = [0, 1] as const;
const { rowCount, columnCount } = packingPuzzleTutorialBoard.frame;
const frameCells = Array.from(
  { length: rowCount * columnCount },
  (_, index) => ({
    row: Math.floor(index / columnCount),
    column: index % columnCount,
  }),
);

function tap(pieceIndex: number): PackingPuzzleTutorialAction {
  return { type: "tap", pieceIndex };
}

function drop(
  pieceIndex: number,
  position: PackingPuzzleCell,
): PackingPuzzleTutorialAction {
  return { type: "drop", pieceIndex, position };
}

function listTurns(pieceIndex: number): PackingPuzzleTutorialAction[] {
  return Array.from({ length: solution[pieceIndex]!.rotation }, () =>
    tap(pieceIndex),
  );
}

function dropOnSolution(pieceIndex: number): PackingPuzzleTutorialAction {
  return drop(pieceIndex, solution[pieceIndex]!.position!);
}

function listSolvingActions(pieceIndex: number): PackingPuzzleTutorialAction[] {
  return [...listTurns(pieceIndex), dropOnSolution(pieceIndex)];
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

const rotateStep = finishTutorialIntro(startTutorial(packingPuzzleTutorial));
const carryStep = performAll(rotateStep, listTurns(turnedPieceIndex));
const chooseStep = performAll(carryStep, [dropOnSolution(turnedPieceIndex)]);
const avoidStep = performAll(chooseStep, listSolvingActions(longPieceIndex));
const freePlay = performAll(avoidStep, [dropOnSolution(squarePieceIndex)]);

/** `pieceIndex` を置ける所のうち、答えと違うもの。 */
function listWrongPlacements(
  state: PackingPuzzleState,
  pieceIndex: number,
): { rotation: number; position: PackingPuzzleCell }[] {
  const placements = frameCells.flatMap((cell) =>
    listPlacementsOnCell(state, cell)
      .filter((placement) => placement.pieceIndex === pieceIndex)
      .map(({ rotation, position }) => ({ rotation, position })),
  );
  return [
    ...new Map(
      placements.map((placement) => [JSON.stringify(placement), placement]),
    ).values(),
  ].filter(
    ({ rotation, position }) =>
      rotation !== solution[pieceIndex]!.rotation ||
      position.row !== solution[pieceIndex]!.position!.row ||
      position.column !== solution[pieceIndex]!.position!.column,
  );
}

function countUnplaced(state: PackingPuzzleState): number {
  return state.filter(({ position }) => position === null).length;
}

function getMessage(progress: Progress) {
  return getTutorialMessage(packingPuzzleTutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

function getStepGuide(progress: Progress) {
  return guidePackingPuzzleTutorialStep(
    packingPuzzleTutorial.steps[progress.stepIndex]!,
    progress.boardState,
  );
}

describe("packingPuzzleTutorial", () => {
  test("ゴールの盤面が完成した盤面であること", () => {
    const solved = isPackingPuzzleSolved(
      packingPuzzleTutorialBoard,
      packingPuzzleTutorial.goal().puzzleState,
    );

    expect(solved).toBe(true);
  });

  test("手順の操作だけで、手順を1つずつ終えて手を離すこと", () => {
    const stepIndices = [
      rotateStep,
      carryStep,
      chooseStep,
      avoidStep,
      freePlay,
    ].map(({ stepIndex }) => stepIndex);

    expect(stepIndices).toEqual([0, 1, 2, 3, 4]);
    expect(getMessage(freePlay)).toBe(packingPuzzleTutorial.freePlay);
  });

  test("回す手順は、1回押すだけでは終わらないこと", () => {
    const { stepIndex } = performAll(rotateStep, [tap(turnedPieceIndex)]);

    expect(stepIndex).toBe(rotateStep.stepIndex);
  });

  const ignoredCases = [
    ["手順のピースと違うピースを押す手", rotateStep, tap(squarePieceIndex)],
    [
      "回す手順でピースを置ける所へ運ぶ手",
      rotateStep,
      drop(squarePieceIndex, { row: 3, column: 3 }),
    ],
    ["運ぶ手順で向きを変える手", carryStep, tap(turnedPieceIndex)],
    ["置き終えたピースを手元へ戻す手", chooseStep, tap(turnedPieceIndex)],
    [
      "印のすき間より先に、ほかの所を埋める手",
      chooseStep,
      dropOnSolution(squarePieceIndex),
    ],
    [
      "枠に掛からない所で離す手",
      carryStep,
      drop(turnedPieceIndex, { row: 9, column: 0 }),
    ],
  ] as const;

  test.each(ignoredCases)("%sは受け付けないこと", (_, before, action) => {
    const progress = performAll(before, [action]);

    expect(progress).toBe(before);
  });

  const violationCases = [
    [
      "回す手順で、丸いクッキーに重なる所",
      rotateStep,
      drop(squarePieceIndex, { row: 0, column: 0 }),
      "丸いクッキーに重なりました",
      "先にこのピースを押して回します",
    ],
    [
      "運ぶ手順で、枠からはみ出す所",
      carryStep,
      drop(turnedPieceIndex, { row: 3, column: 1 }),
      "枠からはみ出しました",
      "灰色の影が印に重なったら離します",
    ],
    [
      "ピースを選ぶ手順で、違うピースが置いてあるピースに重なる所",
      chooseStep,
      drop(squarePieceIndex, { row: 3, column: 2 }),
      "置いてあるピースに重なりました",
      "形を見比べてほかのピースを選びます",
    ],
    [
      "ピースを選ぶ手順で、合うピースの向きが違う所",
      chooseStep,
      drop(longPieceIndex, { row: 1, column: 2 }),
      "枠からはみ出しました",
      "手元で押してすき間に合う向きに回します",
    ],
    [
      "ピースを選ぶ手順で、合う向きのピースがずれた所",
      performAll(chooseStep, listTurns(longPieceIndex)),
      drop(longPieceIndex, { row: 0, column: 0 }),
      "丸いクッキーに重なりました",
      "灰色の影が印に重なったら離します",
    ],
    [
      "置く所を選ぶ手順で違う所に置いた後に、ほかのピースが丸いクッキーに重なる所",
      performAll(avoidStep, [drop(squarePieceIndex, { row: 0, column: 3 })]),
      drop(lastPieceIndexes[1], { row: 1, column: 2 }),
      "丸いクッキーに重なりました",
      "先にこのピースを押して手元に戻します",
    ],
    [
      "手を離した後に、置いてあるピースに重なる所",
      freePlay,
      drop(lastPieceIndexes[0], { row: 1, column: 0 }),
      "置いてあるピースに重なりました",
      "灰色の影が出る所で離します",
    ],
  ] as const;

  test.each(violationCases)(
    "%sで離すと、当たった物と直し方を言うこと",
    (_, before, action, headline, detail) => {
      const progress = performAll(before, [action]);

      expect(progress.violated).toBe(true);
      expect(getMessage(progress)).toEqual({ headline, detail });
    },
  );
});

describe("印のすき間を埋めるピースを選ぶ手順", () => {
  test("4つのピースのうち、手順のピースだけが1通りに入ること", () => {
    const { puzzleState } = chooseStep.boardState;

    const placements = listPlacementsOnCell(puzzleState, longNotch);

    expect(countUnplaced(puzzleState)).toBe(4);
    expect(placements).toEqual([
      { pieceIndex: longPieceIndex, ...solution[longPieceIndex] },
    ]);
  });
});

describe("describePackingPuzzleTutorialOffStep", () => {
  const step = packingPuzzleTutorial.steps[chooseStep.stepIndex]!;
  const unturned = chooseStep.boardState.puzzleState;
  const { puzzleState: turned } = performAll(
    chooseStep,
    listTurns(longPieceIndex),
  ).boardState;
  const elsewhere = { row: 1, column: 2 };
  const cases = [
    [
      "合うピースを違う向きで置いた手",
      unturned,
      drop(longPieceIndex, elsewhere),
      "手元で押してすき間に合う向きに回します",
    ],
    [
      "合うピースを合う向きで違う所に置いた手",
      turned,
      drop(longPieceIndex, elsewhere),
      "灰色の影が印に重なったら離します",
    ],
    [
      "違うピースを置いた手",
      unturned,
      drop(squarePieceIndex, elsewhere),
      "形を見比べて入るピースを選びます",
    ],
  ] as const;

  test.each(cases)(
    "すき間に入るピースを選ぶ手順では、%sに続けてすることを言うこと",
    (_, puzzleState, action, expected) => {
      const message = describePackingPuzzleTutorialOffStep(
        step,
        puzzleState,
        action,
      );

      expect(message).toEqual({
        headline: "先に印のあるすき間を埋めます",
        detail: expected,
      });
    },
  );
});

describe("置く所を選ぶ手順", () => {
  const { puzzleState } = avoidStep.boardState;
  const wrongPlacements = listWrongPlacements(puzzleState, squarePieceIndex);

  test("答えと違う所にも置けて、そこに置くと小さなすき間が残ること", () => {
    const smallGaps = wrongPlacements.map((placement) =>
      findSmallGap(puzzleState.with(squarePieceIndex, placement)),
    );

    expect(smallGaps).toHaveLength(2);
    expect(smallGaps).not.toContain(null);
  });

  test("答えの所に置くと、小さなすき間が残らないこと", () => {
    const smallGap = findSmallGap(freePlay.boardState.puzzleState);

    expect(smallGap).toBeNull();
  });

  test("違う所に置くと、盤面に残して戻し方を言い、戻して置き直すと手順を終えること", () => {
    const { position } = wrongPlacements[0]!;

    const misplaced = performAll(avoidStep, [drop(squarePieceIndex, position)]);
    const recovered = performAll(misplaced, [
      tap(squarePieceIndex),
      dropOnSolution(squarePieceIndex),
    ]);

    expect(misplaced.stepIndex).toBe(avoidStep.stepIndex);
    expect(getStepGuide(misplaced)).toMatchObject({
      pieceIndex: squarePieceIndex,
      gesture: "press",
      message: {
        headline: `${findSmallGap(misplaced.boardState.puzzleState)!.length}マスのすき間が残りました`,
      },
    });
    expect(recovered.stepIndex).toBe(freePlay.stepIndex);
  });
});

describe("手を離した後", () => {
  const { puzzleState } = freePlay.boardState;

  test("入るピースが1つだけの所を探すだけでは、次に置く所が決まらないこと", () => {
    const notch = findNotch(puzzleState);

    expect(countUnplaced(puzzleState)).toBe(2);
    expect(notch).toBeNull();
  });

  test("どちらのピースも、残りのピースで埋められないすき間が残る所を外すと、置く所が答えに決まること", () => {
    const remainingPlacements = lastPieceIndexes.map((pieceIndex, index) =>
      listWrongPlacements(puzzleState, pieceIndex).flatMap((placement) =>
        frameCells.flatMap((cell) =>
          listPlacementsOnCell(
            puzzleState.with(pieceIndex, placement),
            cell,
          ).filter((other) => other.pieceIndex === lastPieceIndexes[1 - index]),
        ),
      ),
    );

    expect(remainingPlacements).toEqual([[], []]);
  });

  const orders = [
    ["並びの順", [...lastPieceIndexes]],
    ["並びと逆の順", lastPieceIndexes.toReversed()],
  ] as const;

  test.each(orders)(
    "残りのピースを%sに入れると、解き終えること",
    (_, order) => {
      const { phase } = performAll(freePlay, order.flatMap(listSolvingActions));

      expect(phase).toBe("solved");
    },
  );

  test("どちらのピースを違う所に置いても、押して手元に戻せば解き終えられること", () => {
    const phases = lastPieceIndexes.flatMap((pieceIndex) =>
      listWrongPlacements(puzzleState, pieceIndex).map(
        ({ rotation, position }) => {
          const misplaced = performAll(freePlay, [
            ...Array.from({ length: rotation }, () => tap(pieceIndex)),
            drop(pieceIndex, position),
          ]);
          const returned = performAll(misplaced, [tap(pieceIndex)]);
          const orientationCount = pieceIndex === 0 ? 2 : 4;
          const turns =
            (solution[pieceIndex]!.rotation - rotation + orientationCount) %
            orientationCount;
          return performAll(returned, [
            ...Array.from({ length: turns }, () => tap(pieceIndex)),
            dropOnSolution(pieceIndex),
            ...listSolvingActions(lastPieceIndexes[1 - pieceIndex]!),
          ]).phase;
        },
      ),
    );

    expect(phases).not.toHaveLength(0);
    expect(new Set(phases)).toEqual(new Set(["solved"]));
  });
});

describe("findPackingPuzzleTutorialHint", () => {
  test("2つ残っていれば、置く所を見比べるピースだけを示すこと", () => {
    const hint = findPackingPuzzleTutorialHint(freePlay.boardState);

    expect(hint).toMatchObject({
      pieceIndex: lastPieceIndexes[0],
      gesture: "carry",
      cells: [],
    });
  });

  const lastPieceCases = [
    ["向きが合っていなければ押すしぐさで", [], "press"],
    ["向きが合っていれば運ぶしぐさで", listTurns(lastPieceIndexes[1]), "carry"],
  ] as const;

  test.each(lastPieceCases)(
    "最後の1つは、%s、入る所と一緒に示すこと",
    (_, turns, gesture) => {
      const { boardState } = performAll(freePlay, [
        ...listSolvingActions(lastPieceIndexes[0]),
        ...turns,
      ]);

      const hint = findPackingPuzzleTutorialHint(boardState);

      expect(hint).toMatchObject({ pieceIndex: lastPieceIndexes[1], gesture });
      expect(hint?.cells).toHaveLength(4);
    },
  );

  test("違う所に置いたピースがあれば、そのピースを戻すよう示すこと", () => {
    const { puzzleState } = freePlay.boardState;
    const hintedPieces = lastPieceIndexes.map((pieceIndex) =>
      listWrongPlacements(puzzleState, pieceIndex).map(
        (placement) =>
          findPackingPuzzleTutorialHint({
            puzzleState: puzzleState.with(pieceIndex, placement),
            rejected: null,
          })?.pieceIndex,
      ),
    );

    expect(hintedPieces.map((pieces) => [...new Set(pieces)])).toEqual([
      [lastPieceIndexes[0]],
      [lastPieceIndexes[1]],
    ]);
  });

  test("どのピースを手元に戻した盤面でも、解き終えていなければ手がかりを返すこと", () => {
    const hints = Array.from(
      { length: 2 ** solution.length - 1 },
      (_, placed) =>
        findPackingPuzzleTutorialHint({
          puzzleState: solution.map((piece, pieceIndex) =>
            placed & (1 << pieceIndex)
              ? piece
              : { rotation: 0, position: null },
          ),
          rejected: null,
        }),
    );

    expect(hints).not.toContain(null);
  });
});

describe("違う所に置いたピースを戻させる案内", () => {
  const { puzzleState } = freePlay.boardState;
  const hints = lastPieceIndexes.flatMap((pieceIndex) =>
    listWrongPlacements(puzzleState, pieceIndex).map((placement) => {
      const state = puzzleState.with(pieceIndex, placement);
      return {
        smallGap: findSmallGap(state),
        hint: findPackingPuzzleTutorialHint({
          puzzleState: state,
          rejected: null,
        })!,
      };
    }),
  );

  test("小さなすき間が残ったら、そのマス数を言い、すき間と戻すピースを浮かび上がらせること", () => {
    const withSmallGap = hints.filter(({ smallGap }) => smallGap !== null);

    expect(withSmallGap).not.toHaveLength(0);
    for (const { smallGap, hint } of withSmallGap) {
      expect(hint.message?.headline).toBe(
        `${smallGap!.length}マスのすき間が残りました`,
      );
      expect(hint.spotlitCells).toEqual(expect.arrayContaining(smallGap!));
      expect(hint.spotlitCells).toHaveLength(smallGap!.length + 4);
    }
  });

  test("小さなすき間が無くても、残りのピースが入らなくなったことを言うこと", () => {
    const headlines = hints
      .filter(({ smallGap }) => smallGap === null)
      .map(({ hint }) => hint.message?.headline);

    expect(headlines).not.toHaveLength(0);
    expect(new Set(headlines)).toEqual(
      new Set(["残りのピースが入らなくなりました"]),
    );
  });
});

describe("guidePackingPuzzleTutorialStep", () => {
  const cases = [
    ["回す手順", rotateStep, turnedPieceIndex, "press", 5],
    ["運ぶ手順", carryStep, turnedPieceIndex, "carry", 5],
    ["ピースを選ぶ手順", chooseStep, null, "carry", 1],
    ["置く所を選ぶ手順", avoidStep, squarePieceIndex, "carry", 0],
  ] as const;

  test.each(cases)(
    "%sで、示すピースとしぐさと、印を付けるマスの数を決めること",
    (_, progress, expectedPiece, expectedGesture, expectedCount) => {
      const { pieceIndex, gesture, cells } = getStepGuide(progress);

      expect(pieceIndex).toBe(expectedPiece);
      expect(gesture).toBe(expectedGesture);
      expect(cells).toHaveLength(expectedCount);
    },
  );
});

describe("getPackingPuzzleTutorialProgressRatio", () => {
  test("答えの所に入ったピースの割合を返すこと", () => {
    const ratio = getPackingPuzzleTutorialProgressRatio(avoidStep.boardState);

    expect(ratio).toBe(0.4);
  });
});
