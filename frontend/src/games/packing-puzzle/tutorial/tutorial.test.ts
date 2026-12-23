import { createInitialPackingPuzzleState } from "@/games/packing-puzzle/puzzle/board";
import { isPackingPuzzleSolved } from "@/games/packing-puzzle/puzzle/rules";
import {
  _private,
  findPackingPuzzleTutorialHint,
  getPackingPuzzleTutorialCue,
  getPackingPuzzleTutorialProgressRatio,
  isPackingPuzzleTutorialOffStepDrop,
  type PackingPuzzleTutorialAction,
  type PackingPuzzleTutorialBoardState,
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
  PackingPuzzleTutorialBoardState
>;

const {
  solution,
  edgePieceIndex,
  squarePieceIndex,
  wedgedPieceIndex,
  edgeNotch,
  listPlacementsOnCell,
  findNotch,
} = _private;
const middlePieceIndex = 2;
const cornerPieceIndex = 4;

function tap(pieceIndex: number): PackingPuzzleTutorialAction {
  return { type: "tap", pieceIndex };
}

function dropOnSolution(pieceIndex: number): PackingPuzzleTutorialAction {
  return {
    type: "drop",
    pieceIndex,
    position: solution[pieceIndex]!.position!,
  };
}

function listSolvingActions(pieceIndex: number): PackingPuzzleTutorialAction[] {
  return [
    ...Array.from({ length: solution[pieceIndex]!.rotation }, () =>
      tap(pieceIndex),
    ),
    dropOnSolution(pieceIndex),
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
const wedgeStep = performAll(rotateStep, [tap(wedgedPieceIndex)]);
const notchStep = performAll(wedgeStep, [
  tap(wedgedPieceIndex),
  dropOnSolution(wedgedPieceIndex),
]);
const freePlay = performAll(notchStep, listSolvingActions(edgePieceIndex));

function getMessage(progress: Progress) {
  return getTutorialMessage(packingPuzzleTutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

function isOffStep(
  progress: Progress,
  action: PackingPuzzleTutorialAction,
): boolean {
  return isPackingPuzzleTutorialOffStepDrop(
    getTutorialSituation(packingPuzzleTutorial, progress),
    progress.boardState,
    action,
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
      firstStep,
      rotateStep,
      wedgeStep,
      notchStep,
      freePlay,
    ].map(({ stepIndex }) => stepIndex);

    expect(stepIndices).toEqual([0, 1, 2, 3, 4]);
    expect(getMessage(freePlay)).toBe(packingPuzzleTutorial.freePlay);
  });

  test("どちらの順に残りのピースを入れても、解き終えること", () => {
    const phases = [
      [middlePieceIndex, cornerPieceIndex],
      [cornerPieceIndex, middlePieceIndex],
    ].map(
      (order) => performAll(freePlay, order.flatMap(listSolvingActions)).phase,
    );

    expect(phases).toEqual(["solved", "solved"]);
  });

  test("運ぶだけの手順のピースは、押しても形が変わらないので、押しても手順を続けられること", () => {
    const progress = performAll(firstStep, [
      tap(squarePieceIndex),
      dropOnSolution(squarePieceIndex),
    ]);

    expect(progress.stepIndex).toBe(1);
  });

  test("手順のピースと違うピースの操作は受け付けないこと", () => {
    const progress = performAll(firstStep, [tap(cornerPieceIndex)]);

    expect(progress).toBe(firstStep);
  });

  test("置き終えたピースは、手順の間は手元へ戻させないこと", () => {
    const progress = performAll(notchStep, [tap(wedgedPieceIndex)]);

    expect(progress).toBe(notchStep);
  });

  test("チョコの間に入れる手順は、もう一度回さずに印の所へ運ぶだけでは終わらないこと", () => {
    const progress = performAll(wedgeStep, [dropOnSolution(wedgedPieceIndex)]);

    expect(progress.stepIndex).toBe(wedgeStep.stepIndex);
    expect(progress.violated).toBe(true);
  });

  const violationCases = [
    [
      "チョコに重なる所",
      firstStep,
      squarePieceIndex,
      { row: 1, column: 1 },
      "チョコに重なりました",
    ],
    [
      "枠からはみ出す所",
      firstStep,
      squarePieceIndex,
      { row: -1, column: 3 },
      "枠からはみ出しました",
    ],
    [
      "置いてあるピースに重なる所",
      freePlay,
      middlePieceIndex,
      { row: 0, column: 2 },
      "置いてあるピースに重なりました",
    ],
  ] as const;

  test.each(violationCases)(
    "%sで離すと、当たった物を言うこと",
    (_, before, pieceIndex, position, expected) => {
      const progress = performAll(before, [
        { type: "drop", pieceIndex, position },
      ]);

      expect(getMessage(progress).headline).toBe(expected);
    },
  );

  test("枠の外で離しただけでは、置けないことを言わないこと", () => {
    const progress = performAll(firstStep, [
      {
        type: "drop",
        pieceIndex: squarePieceIndex,
        position: { row: 9, column: 0 },
      },
    ]);

    expect(progress).toBe(firstStep);
  });
});

describe("isPackingPuzzleTutorialOffStepDrop", () => {
  const cases = [
    [
      "印と違う空いた所へ置く手",
      firstStep,
      {
        type: "drop",
        pieceIndex: squarePieceIndex,
        position: { row: 2, column: 3 },
      },
      true,
    ],
    [
      "回す手順でピースを運ぶ手",
      rotateStep,
      dropOnSolution(wedgedPieceIndex),
      true,
    ],
    ["回す手順で押す手", rotateStep, tap(wedgedPieceIndex), false],
    ["手順どおりに置く手", firstStep, dropOnSolution(squarePieceIndex), false],
    ["手を離した後の手", freePlay, dropOnSolution(middlePieceIndex), false],
  ] as const;

  test.each(cases)("%sを見分けること", (_, progress, action, expected) => {
    const offStep = isOffStep(progress, action);

    expect(offStep).toBe(expected);
  });

  test("印のすき間より先にほかの所を埋める手を、外れた手とみなして置かせないこと", () => {
    const turned = performAll(
      notchStep,
      listSolvingActions(cornerPieceIndex).slice(0, -1),
    );
    const action = dropOnSolution(cornerPieceIndex);

    const progress = performAll(turned, [action]);

    expect(isOffStep(turned, action)).toBe(true);
    expect(progress).toBe(turned);
  });
});

describe("入るピースが1つだけのすき間", () => {
  test("ピースを探させる手順の印のすき間には、3つのピースのうち手順のピースだけが1通りに入ること", () => {
    const { puzzleState } = notchStep.boardState;

    const placements = listPlacementsOnCell(puzzleState, edgeNotch);

    expect(
      puzzleState.filter(({ position }) => position === null),
    ).toHaveLength(3);
    expect(placements).toEqual([
      { pieceIndex: edgePieceIndex, ...solution[edgePieceIndex] },
    ]);
  });

  test("手を離した後にも、2つのピースから1つに決まるすき間が残ること", () => {
    const { puzzleState } = freePlay.boardState;

    const notch = findNotch(puzzleState);

    expect(
      puzzleState.filter(({ position }) => position === null),
    ).toHaveLength(2);
    expect(notch).not.toBeNull();
  });

  test("どのピースから置いた盤面でも、見つけたすき間に入るのは答えの置き方だけであること", () => {
    const initial = createInitialPackingPuzzleState(packingPuzzleTutorialBoard);
    const states = Array.from({ length: 2 ** solution.length }, (_, placed) =>
      initial.map((piece, pieceIndex) =>
        placed & (1 << pieceIndex) ? solution[pieceIndex]! : piece,
      ),
    );

    const placements = states.flatMap((state) => {
      const notch = findNotch(state);
      return notch === null ? [] : listPlacementsOnCell(state, notch);
    });

    expect(placements).toEqual(
      placements.map(({ pieceIndex }) => ({
        pieceIndex,
        ...solution[pieceIndex],
      })),
    );
  });
});

describe("findPackingPuzzleTutorialHint", () => {
  test("ピースが2つ以上残っていれば、1つに決まるすき間を示すこと", () => {
    const hint = findPackingPuzzleTutorialHint(freePlay.boardState);

    expect(hint).toMatchObject({
      pieceIndex: null,
      cells: [findNotch(freePlay.boardState.puzzleState)],
    });
  });

  test("最後の1つなら、そのピースと入る所を示すこと", () => {
    const { boardState } = performAll(
      freePlay,
      listSolvingActions(middlePieceIndex),
    );

    const hint = findPackingPuzzleTutorialHint(boardState);

    expect(hint?.pieceIndex).toBe(cornerPieceIndex);
    expect(hint?.cells).toHaveLength(5);
  });

  describe("答えと違う所に置いたピースがある場合", () => {
    const { puzzleState } = freePlay.boardState;
    const misplacedStates = [0, 1, 2, 3, 4]
      .flatMap((row) =>
        [0, 1, 2, 3, 4].flatMap((column) =>
          listPlacementsOnCell(puzzleState, { row, column }),
        ),
      )
      .filter(
        ({ pieceIndex, rotation, position }) =>
          rotation !== solution[pieceIndex]!.rotation ||
          position.row !== solution[pieceIndex]!.position!.row ||
          position.column !== solution[pieceIndex]!.position!.column,
      )
      .map(({ pieceIndex, rotation, position }) => ({
        pieceIndex,
        state: puzzleState.with(pieceIndex, { rotation, position }),
      }));

    test("そのピースを戻すよう示すこと", () => {
      const hintedPieces = misplacedStates.map(
        ({ state }) =>
          findPackingPuzzleTutorialHint({ puzzleState: state, obstacle: null })
            ?.pieceIndex,
      );

      expect(misplacedStates).not.toHaveLength(0);
      expect(hintedPieces).toEqual(
        misplacedStates.map(({ pieceIndex }) => pieceIndex),
      );
    });

    test("残りのピースがどの向きでも入らないこと", () => {
      const lastPlacements = misplacedStates.flatMap(({ state }) =>
        [0, 1, 2, 3, 4].flatMap((row) =>
          [0, 1, 2, 3, 4].flatMap((column) =>
            listPlacementsOnCell(state, { row, column }),
          ),
        ),
      );

      expect(lastPlacements).toEqual([]);
    });
  });
});

describe("getPackingPuzzleTutorialCue", () => {
  const cases = [
    ["運ぶ手順", firstStep, squarePieceIndex, 4],
    ["回す手順", rotateStep, wedgedPieceIndex, 0],
    ["チョコの間に入れる手順", wedgeStep, wedgedPieceIndex, 4],
    ["ピースを探させる手順", notchStep, null, 1],
    ["手を離した後", freePlay, null, 0],
  ] as const;

  test.each(cases)(
    "%sで、示すピースと印を付けるマスの数を決めること",
    (_, progress, expectedPiece, expectedCount) => {
      const { pieceIndex, cells } = getPackingPuzzleTutorialCue(
        getTutorialSituation(packingPuzzleTutorial, progress),
      );

      expect(pieceIndex).toBe(expectedPiece);
      expect(cells).toHaveLength(expectedCount);
    },
  );
});

describe("getPackingPuzzleTutorialProgressRatio", () => {
  test("答えの所に入ったピースの割合を返すこと", () => {
    const ratio = getPackingPuzzleTutorialProgressRatio(notchStep.boardState);

    expect(ratio).toBe(0.4);
  });
});
