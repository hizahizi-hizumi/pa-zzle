import {
  getPlacedTangramPolygon,
  getTangramPieceShape,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import {
  subtractPoints,
  type TangramPoint,
} from "@/games/tangram/puzzle/geometry";
import {
  countTangramTurns,
  getTangramPolygonCenter,
  tangramPieces,
} from "@/games/tangram/puzzle/pieces";
import {
  canPlaceTangramPiece,
  isTangramSolved,
} from "@/games/tangram/puzzle/rules";
import type { TangramAction } from "@/games/tangram/puzzle/transitions";
import {
  _private,
  findTangramTutorialHint,
  getTangramTutorialProgressRatio,
  tangramTutorial,
  tangramTutorialBoard,
} from "@/games/tangram/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const { solution, sharpCorner } = _private;
const [mediumIndex, parallelogramIndex, leftEarIndex, rightEarIndex] = [
  2, 3, 5, 6,
] as const;
/** 右の耳の先としっぽの先。 */
const rightEarTip = tangramTutorialBoard.outline[2]!;
const tailTip = tangramTutorialBoard.outline[7]!;

const beginning = finishTutorialIntro(startTutorial(tangramTutorial));

type Progress = typeof beginning;

function perform(
  actions: readonly TangramAction[],
  from: Progress = beginning,
): Progress {
  return actions.reduce(
    (progress, action) =>
      performTutorialAction(tangramTutorial, progress, action),
    from,
  );
}

function tap(pieceIndex: number, count = 1): TangramAction[] {
  return Array.from({ length: count }, () => ({ type: "tap", pieceIndex }));
}

/** `spotIndex` のピースが答えで入る所へ運ぶ。 */
function carry(pieceIndex: number, spotIndex = pieceIndex): TangramAction {
  return {
    type: "drop",
    pieceIndex,
    center: getTangramPolygonCenter(
      getPlacedTangramPolygon(solution, spotIndex)!,
    ),
  };
}

const flip: TangramAction = { type: "flip", pieceIndex: parallelogramIndex };
const operationActions = [...tap(mediumIndex, 2), carry(mediumIndex), flip];
const choosing = perform(operationActions);
const leftEarActions = [...tap(leftEarIndex, 2), carry(leftEarIndex)];
const freePlay = perform(leftEarActions, choosing);

/** 手元のピースのうち、どれかの向きで `corner` に角を合わせて入る置き方。同じ形の2枚は1枚だけ数える。 */
function listPlacementsAt(state: TangramState, corner: TangramPoint) {
  const inHand = state.flatMap(({ position }, pieceIndex) =>
    position === null ? [pieceIndex] : [],
  );
  const kinds = [...new Set(inHand.map((index) => tangramPieces[index]!))];
  return kinds.flatMap((kind) => {
    const pieceIndex = inHand.find((index) => tangramPieces[index] === kind)!;
    return [false, true]
      .flatMap((flipped) =>
        Array.from({ length: countTangramTurns(kind) }, (_, turn) => ({
          turn,
          flipped,
        })),
      )
      .filter(({ flipped }) => !flipped || kind === "parallelogram")
      .flatMap((orientation) => {
        const turned = state.with(pieceIndex, {
          ...orientation,
          position: null,
        });
        return getTangramPieceShape(turned, pieceIndex)
          .map((vertex) => subtractPoints(corner, vertex))
          .filter((position) =>
            canPlaceTangramPiece(
              tangramTutorialBoard,
              turned,
              pieceIndex,
              position,
            ),
          )
          .map((position) => ({ kind, ...orientation, position }));
      });
  });
}

function getSolvedPlacement(pieceIndex: number) {
  return { kind: tangramPieces[pieceIndex], ...solution[pieceIndex]! };
}

describe("tangramTutorial", () => {
  test("始めの盤面とゴールの盤面が、同じ影の未完成と完成であること", () => {
    const states = [tangramTutorial.start(), tangramTutorial.goal()];

    const solved = states.map(({ puzzleState }) =>
      isTangramSolved(tangramTutorialBoard, puzzleState),
    );

    expect(solved).toEqual([false, true]);
  });

  test("手順のとおりに進めると、手を離すところまで進むこと", () => {
    const { stepIndex, phase, earnedRuleIds } = freePlay;

    expect(stepIndex).toBe(tangramTutorial.steps.length);
    expect(phase).toBe("playing");
    expect(earnedRuleIds).toEqual(["turn", "corner"]);
  });

  describe("とがった角に入るピースを選ぶ手順", () => {
    const { puzzleState } = choosing.boardState;

    test("手元に2種類以上のピースがあり、印の角に入る置き方は答えの1通りだけであること", () => {
      const kinds = new Set(
        puzzleState.flatMap(({ position }, pieceIndex) =>
          position === null ? [tangramPieces[pieceIndex]] : [],
        ),
      );

      const placements = listPlacementsAt(puzzleState, sharpCorner);

      expect(kinds.size).toBeGreaterThan(1);
      expect(placements).toEqual([getSolvedPlacement(leftEarIndex)]);
    });

    test("向きを変えずに運ぶだけでは、どのピースでも進まないこと", () => {
      const stepIndexes = [parallelogramIndex, leftEarIndex, rightEarIndex].map(
        (pieceIndex) =>
          perform([carry(pieceIndex, leftEarIndex)], choosing).stepIndex,
      );

      expect(stepIndexes).toEqual([3, 3, 3]);
    });

    test("同じ形のもう1枚でも進むこと", () => {
      const { stepIndex } = perform(
        [...tap(rightEarIndex, 6), carry(rightEarIndex, leftEarIndex)],
        choosing,
      );

      expect(stepIndex).toBe(4);
    });

    const violationCases = [
      [
        "入らない形のピース",
        [carry(parallelogramIndex, leftEarIndex)],
        "角の形と見比べてほかのピースを選びます",
      ],
      [
        "向きの違うピース",
        [carry(leftEarIndex)],
        "ピースを押して角に合う向きに回します",
      ],
      [
        "向きは合っているピース",
        [
          ...tap(leftEarIndex, 2),
          {
            type: "drop",
            pieceIndex: leftEarIndex,
            center: { x: 1, y: 2 },
          } as const,
        ],
        "濃い形が印の角に出たら離します",
      ],
    ] as const;

    test.each(violationCases)(
      "%sを置けない所で離すと、次にすることを言うこと",
      (_, actions, expected) => {
        const message = getTutorialMessage(
          tangramTutorial,
          perform(actions, choosing),
          { entry: "home", violationSettled: true },
        );

        expect(message.detail).toBe(expected);
      },
    );
  });

  describe("手を離した後", () => {
    const rightEarFilled = perform(
      [...tap(rightEarIndex, 2), carry(rightEarIndex)],
      freePlay,
    );

    test("残りのとがった角に入る置き方が、順に1通りずつに決まること", () => {
      const placements = [
        listPlacementsAt(freePlay.boardState.puzzleState, rightEarTip),
        listPlacementsAt(rightEarFilled.boardState.puzzleState, tailTip),
      ];

      expect(placements).toEqual([
        [getSolvedPlacement(rightEarIndex)],
        [getSolvedPlacement(parallelogramIndex)],
      ]);
    });

    test("残りを置くと、解き終えること", () => {
      const { phase } = perform(
        [...tap(parallelogramIndex, 2), carry(parallelogramIndex)],
        rightEarFilled,
      );

      expect(phase).toBe("solved");
    });
  });

  const ignoredCases = [
    ["回す手順で、ほかのピースを押す", beginning, tap(leftEarIndex)],
    ["回す手順で、向きを合わせる前に運ぶ", beginning, [carry(mediumIndex)]],
    ["回す手順で、平行四辺形を裏返す", beginning, [flip]],
    ["選ぶ手順で、置いてあるピースを押す", choosing, tap(mediumIndex)],
  ] as const;

  test.each(ignoredCases)("%s手を受け付けないこと", (_, from, actions) => {
    const progress = perform(actions, from);

    expect(progress).toBe(from);
  });

  test("選ぶ手順で、印と違う所に入る手は、置かずに手元へ戻すこと", () => {
    const turned = perform(tap(rightEarIndex, 2), choosing);

    const progress = perform([carry(rightEarIndex)], turned);

    expect(progress).toBe(turned);
  });
});

describe("findTangramTutorialHint", () => {
  const hintCases = [
    [
      "右の耳が空いている間は、そこに入るピースを回すこと",
      freePlay,
      { pieceIndex: rightEarIndex, gesture: "press" },
      rightEarIndex,
    ],
    [
      "平行四辺形だけが残ったら、合う向きまで回すこと",
      perform([...tap(rightEarIndex, 2), carry(rightEarIndex)], freePlay),
      { pieceIndex: parallelogramIndex, gesture: "press" },
      parallelogramIndex,
    ],
    [
      "平行四辺形を裏返し直していたら、もう一度裏返すこと",
      perform([...tap(rightEarIndex, 2), carry(rightEarIndex), flip], freePlay),
      { pieceIndex: parallelogramIndex, gesture: "flip" },
      parallelogramIndex,
    ],
  ] as const;

  test.each(hintCases)("%sを示すこと", (_, progress, operation, spotIndex) => {
    const hint = findTangramTutorialHint(progress.boardState);

    expect(hint).toMatchObject({
      operation,
      target: getPlacedTangramPolygon(solution, spotIndex),
    });
  });

  test("答えと違う所にピースを置いたら、手元に戻すことを示すこと", () => {
    const { boardState } = perform(
      [
        ...tap(rightEarIndex, 2),
        {
          type: "drop",
          pieceIndex: rightEarIndex,
          center: { x: 14 / 3, y: 4 },
        },
      ],
      freePlay,
    );

    const hint = findTangramTutorialHint(boardState);

    expect(boardState.puzzleState[rightEarIndex]!.position).not.toBeNull();
    expect(hint).toMatchObject({
      operation: { pieceIndex: rightEarIndex, gesture: "press" },
      target: null,
    });
  });
});

describe("getTangramTutorialProgressRatio", () => {
  test("始めに手元にある4枚のうち、置き終えた割合を返すこと", () => {
    const ratio = getTangramTutorialProgressRatio(freePlay.boardState);

    expect(ratio).toBeCloseTo(1 / 2, 6);
  });
});
