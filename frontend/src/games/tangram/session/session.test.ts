import {
  liftPiece,
  solvedBoards,
} from "@/games/tangram/puzzle/board.test-support";
import {
  canRestartTangramSession,
  createTangramSession,
  dropTangramSessionPiece,
  flipTangramSessionPiece,
  getTangramSessionResult,
  restartTangramSession,
  type TangramSession,
  tapTangramSessionPiece,
} from "@/games/tangram/session/session";

const { board: problem, solution } = solvedBoards.square;
const [largeIndex, parallelogramIndex] = [0, 3] as const;
const largeCenter = { x: 2, y: 10 / 3 };
const farCenter = { x: 20, y: 20 };

const started = createTangramSession(problem, 1_000);
const placed = dropTangramSessionPiece(started, largeIndex, largeCenter, 2_000);

const lastPiece: TangramSession = {
  ...started,
  puzzleState: liftPiece(solution, largeIndex),
  placeCount: 8,
  returnCount: 2,
  restartCount: 1,
};
const cleared = dropTangramSessionPiece(
  lastPiece,
  largeIndex,
  largeCenter,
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

describe("tapTangramSessionPiece", () => {
  test("手元のピースを回し、置いた回数も戻した回数も数えないこと", () => {
    const session = tapTangramSessionPiece(started, largeIndex, 2_000);

    expect(session.puzzleState[largeIndex]?.turn).toBe(2);
    expect([session.placeCount, session.returnCount]).toEqual([0, 0]);
  });

  test("置いたピースを手元へ戻し、戻した回数を数えること", () => {
    const session = tapTangramSessionPiece(placed, largeIndex, 3_000);

    expect(session.puzzleState[largeIndex]?.position).toBeNull();
    expect([session.placeCount, session.returnCount]).toEqual([1, 1]);
  });
});

describe("flipTangramSessionPiece", () => {
  test("手元の平行四辺形を裏返し、置いた回数も戻した回数も数えないこと", () => {
    const session = flipTangramSessionPiece(started, parallelogramIndex, 2_000);

    expect(session.puzzleState[parallelogramIndex]?.flipped).toBe(false);
    expect([session.placeCount, session.returnCount]).toEqual([0, 0]);
  });
});

describe("dropTangramSessionPiece", () => {
  test("置いたピースを影の中で動かすと、置いた回数に数えること", () => {
    const session = dropTangramSessionPiece(
      placed,
      largeIndex,
      { x: 2, y: 4 / 3 },
      3_000,
    );

    expect([session.placeCount, session.returnCount]).toEqual([2, 0]);
  });

  test("置いたピースを落ち着く所の無い所で離すと、戻した回数に数えること", () => {
    const session = dropTangramSessionPiece(
      placed,
      largeIndex,
      farCenter,
      3_000,
    );

    expect([session.placeCount, session.returnCount]).toEqual([1, 1]);
  });

  test("手元のピースを落ち着く所の無い所で離しても、session を変えないこと", () => {
    const session = dropTangramSessionPiece(
      started,
      largeIndex,
      farCenter,
      2_000,
    );

    expect(session).toBe(started);
  });

  test("最後のピースが入るとクリアにし、その時刻を残すこと", () => {
    const session = dropTangramSessionPiece(
      lastPiece,
      largeIndex,
      largeCenter,
      61_000,
    );

    expect(session.status).toBe("cleared");
    expect(session.clearedAt).toBe(61_000);
  });
});

describe("restartTangramSession", () => {
  const turned = tapTangramSessionPiece(placed, parallelogramIndex, 3_000);

  test("置き場所も向きも始めに戻し、時間と計数を引き継ぐこと", () => {
    const session = restartTangramSession(turned);

    expect(session).toEqual({ ...started, placeCount: 1, restartCount: 1 });
  });

  test("回しただけのピースがあれば戻せること", () => {
    const restartable = canRestartTangramSession(
      tapTangramSessionPiece(started, largeIndex, 2_000),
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
  test("どの操作も受け付けないこと", () => {
    const tapped = tapTangramSessionPiece(cleared, largeIndex, 62_000);
    const flipped = flipTangramSessionPiece(
      cleared,
      parallelogramIndex,
      62_000,
    );
    const dropped = dropTangramSessionPiece(
      cleared,
      largeIndex,
      farCenter,
      62_000,
    );

    expect([tapped, flipped, dropped]).toEqual([cleared, cleared, cleared]);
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
