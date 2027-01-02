import {
  liftPiece,
  solvedBoards,
} from "@/games/tangram/puzzle/board.test-support";
import type { TangramAction } from "@/games/tangram/puzzle/transitions";
import {
  canRestartTangramSession,
  createTangramSession,
  getTangramSessionResult,
  performTangramSessionAction,
  restartTangramSession,
  type TangramSession,
} from "@/games/tangram/session/session";

const { board: problem, solution } = solvedBoards.square;
const [largeIndex, parallelogramIndex] = [0, 3] as const;
const largeCenter = { x: 2, y: 10 / 3 };
const farCenter = { x: 20, y: 20 };

const started = createTangramSession(problem, 1_000);
const placed = performTangramSessionAction(
  started,
  { type: "drop", pieceIndex: largeIndex, center: largeCenter },
  2_000,
);

const lastPiece: TangramSession = {
  ...started,
  puzzleState: liftPiece(solution, largeIndex),
  placeCount: 8,
  returnCount: 2,
  restartCount: 1,
};
const cleared = performTangramSessionAction(
  lastPiece,
  { type: "drop", pieceIndex: largeIndex, center: largeCenter },
  61_000,
);

describe("createTangramSession", () => {
  test("全部のピースを手元に置き、計数を0から始めること", () => {
    const { status, puzzleState, placeCount, returnCount, restartCount } =
      createTangramSession(problem, 1_000);

    expect(status).toBe("playing");
    expect(puzzleState.every(({ position }) => position === null)).toBe(true);
    expect([placeCount, returnCount, restartCount]).toEqual([0, 0, 0]);
  });
});

describe("performTangramSessionAction", () => {
  test("手元のピースを回し、置いた回数も戻した回数も数えないこと", () => {
    const session = performTangramSessionAction(
      started,
      { type: "tap", pieceIndex: largeIndex },
      2_000,
    );

    expect(session.puzzleState[largeIndex]?.turn).toBe(2);
    expect([session.placeCount, session.returnCount]).toEqual([0, 0]);
  });

  test("置いたピースを手元へ戻し、戻した回数を数えること", () => {
    const session = performTangramSessionAction(
      placed,
      { type: "tap", pieceIndex: largeIndex },
      3_000,
    );

    expect(session.puzzleState[largeIndex]?.position).toBeNull();
    expect([session.placeCount, session.returnCount]).toEqual([1, 1]);
  });

  test("手元の平行四辺形を裏返し、置いた回数も戻した回数も数えないこと", () => {
    const session = performTangramSessionAction(
      started,
      { type: "flip", pieceIndex: parallelogramIndex },
      2_000,
    );

    expect(session.puzzleState[parallelogramIndex]?.flipped).toBe(false);
    expect([session.placeCount, session.returnCount]).toEqual([0, 0]);
  });

  test("影の上の平行四辺形を裏返すと手元へ戻し、戻した回数に数えること", () => {
    const session = performTangramSessionAction(
      lastPiece,
      { type: "flip", pieceIndex: parallelogramIndex },
      2_000,
    );

    expect(session.puzzleState[parallelogramIndex]?.position).toBeNull();
    expect([session.placeCount, session.returnCount]).toEqual([8, 3]);
  });

  test("置いたピースを影の中で動かすと、置いた回数に数えること", () => {
    const session = performTangramSessionAction(
      placed,
      { type: "drop", pieceIndex: largeIndex, center: { x: 2, y: 4 / 3 } },
      3_000,
    );

    expect([session.placeCount, session.returnCount]).toEqual([2, 0]);
  });

  test("置いたピースを落ち着く所の無い所で離すと、戻した回数に数えること", () => {
    const session = performTangramSessionAction(
      placed,
      { type: "drop", pieceIndex: largeIndex, center: farCenter },
      3_000,
    );

    expect([session.placeCount, session.returnCount]).toEqual([1, 1]);
  });

  test("手元のピースを落ち着く所の無い所で離しても、session を変えないこと", () => {
    const session = performTangramSessionAction(
      started,
      { type: "drop", pieceIndex: largeIndex, center: farCenter },
      2_000,
    );

    expect(session).toBe(started);
  });

  test("最後のピースが入るとクリアにし、その時刻を残すこと", () => {
    const session = performTangramSessionAction(
      lastPiece,
      { type: "drop", pieceIndex: largeIndex, center: largeCenter },
      61_000,
    );

    expect(session.status).toBe("cleared");
    expect(session.clearedAt).toBe(61_000);
  });
});

describe("restartTangramSession", () => {
  const turned = performTangramSessionAction(
    placed,
    { type: "tap", pieceIndex: parallelogramIndex },
    3_000,
  );

  test("置き場所も向きも始めに戻し、時間と計数を引き継ぐこと", () => {
    const session = restartTangramSession(turned);

    expect(session).toEqual({ ...started, placeCount: 1, restartCount: 1 });
  });

  test("回しただけのピースがあれば戻せること", () => {
    const restartable = canRestartTangramSession(
      performTangramSessionAction(
        started,
        { type: "tap", pieceIndex: largeIndex },
        2_000,
      ),
    );

    expect(restartable).toBe(true);
  });

  const unchangedCases = [
    ["始めの状態", started],
    ["クリアした状態", cleared],
  ] as const;

  test.each(unchangedCases)(
    "%sでは何もせず、回数も数えないこと",
    (_, session) => {
      const restarted = restartTangramSession(session);

      expect(restarted).toBe(session);
    },
  );
});

describe("クリアした後の場合", () => {
  const actionCases: readonly [string, TangramAction][] = [
    ["ピースを押す", { type: "tap", pieceIndex: largeIndex }],
    ["裏返す", { type: "flip", pieceIndex: parallelogramIndex }],
    [
      "ピースを影の外で離す",
      { type: "drop", pieceIndex: largeIndex, center: farCenter },
    ],
  ];

  test.each(actionCases)("%s操作を受け付けないこと", (_, action) => {
    const session = performTangramSessionAction(cleared, action, 62_000);

    expect(session).toBe(cleared);
  });
});

describe("getTangramSessionResult", () => {
  test("始めからクリアまでの時間と計数を返すこと", () => {
    const result = getTangramSessionResult(cleared);

    expect(result).toEqual({
      elapsedMs: 60_000,
      placeCount: 9,
      returnCount: 2,
      restartCount: 1,
    });
  });

  test("クリアするまでは null を返すこと", () => {
    const result = getTangramSessionResult(placed);

    expect(result).toBeNull();
  });
});
