import {
  createPackingPuzzleProblem,
  createPackingPuzzleSolution,
  PACKING_PUZZLE_GENERATOR_VERSION,
  type PackingPuzzleProblemIdentity,
} from "@/games/packing-puzzle/problem/problem";
import {
  canRestartPackingPuzzleSession,
  createPackingPuzzleSession,
  dropPackingPuzzleSessionPiece,
  getPackingPuzzleSessionResult,
  type PackingPuzzleSession,
  restartPackingPuzzleSession,
  tapPackingPuzzleSessionPiece,
} from "@/games/packing-puzzle/session/session";

const identity: PackingPuzzleProblemIdentity = {
  generatorVersion: PACKING_PUZZLE_GENERATOR_VERSION,
  seed: "AAAB#/AABBB/DD##C/DDCCC",
  conditions: { initialRotations: [3, 0, 0, 0] },
};
const problem = createPackingPuzzleProblem(identity);
const solution = createPackingPuzzleSolution(identity);
const [turnedIndex, squareIndex] = [0, 3] as const;
const topLeft = { row: 0, column: 0 };

const started = createPackingPuzzleSession(problem, 1_000);
const placed = dropPackingPuzzleSessionPiece(
  started,
  squareIndex,
  topLeft,
  2_000,
);

/** `turnedIndex` のほかを答えの所へ置いた、残り1個の局面。 */
const lastPiece: PackingPuzzleSession = {
  ...started,
  puzzleState: solution.with(turnedIndex, {
    ...solution[turnedIndex]!,
    position: null,
  }),
  placeCount: 5,
  returnCount: 2,
  restartCount: 1,
};
const cleared = dropPackingPuzzleSessionPiece(
  lastPiece,
  turnedIndex,
  topLeft,
  61_000,
);

describe("createPackingPuzzleSession", () => {
  test("全部のピースを手元に置き、計数を0から始めること", () => {
    const { status, puzzleState, placeCount, returnCount, restartCount } =
      createPackingPuzzleSession(problem, 1_000);

    expect(status).toBe("playing");
    expect(puzzleState.every(({ position }) => position === null)).toBe(true);
    expect([placeCount, returnCount, restartCount]).toEqual([0, 0, 0]);
  });
});

describe("tapPackingPuzzleSessionPiece", () => {
  test("手元のピースを回し、置いた回数も戻した回数も数えないこと", () => {
    const session = tapPackingPuzzleSessionPiece(started, turnedIndex, 2_000);

    expect(session.puzzleState[turnedIndex]?.rotation).toBe(1);
    expect([session.placeCount, session.returnCount]).toEqual([0, 0]);
  });

  test("置いたピースを手元へ戻し、戻した回数を数えること", () => {
    const session = tapPackingPuzzleSessionPiece(placed, squareIndex, 3_000);

    expect(session.puzzleState[squareIndex]?.position).toBeNull();
    expect([session.placeCount, session.returnCount]).toEqual([1, 1]);
  });
});

describe("dropPackingPuzzleSessionPiece", () => {
  test("置いたピースを枠の中で動かすと、置いた回数に数えること", () => {
    const session = dropPackingPuzzleSessionPiece(
      placed,
      squareIndex,
      { row: 0, column: 1 },
      3_000,
    );

    expect([session.placeCount, session.returnCount]).toEqual([2, 0]);
  });

  test("置いたピースを置けない所で離すと、戻した回数に数えること", () => {
    const session = dropPackingPuzzleSessionPiece(
      placed,
      squareIndex,
      { row: 9, column: 0 },
      3_000,
    );

    expect([session.placeCount, session.returnCount]).toEqual([1, 1]);
  });

  test("手元のピースを置けない所で離しても、session を変えないこと", () => {
    const session = dropPackingPuzzleSessionPiece(
      started,
      squareIndex,
      { row: 9, column: 0 },
      2_000,
    );

    expect(session).toBe(started);
  });

  test("最後のピースが入るとクリアにし、その時刻を残すこと", () => {
    const session = dropPackingPuzzleSessionPiece(
      lastPiece,
      turnedIndex,
      topLeft,
      61_000,
    );

    expect(session.status).toBe("cleared");
    expect(session.clearedAt).toBe(61_000);
  });
});

describe("restartPackingPuzzleSession", () => {
  const turned = tapPackingPuzzleSessionPiece(placed, turnedIndex, 3_000);

  test("置き場所も向きも始めに戻し、時間と計数を引き継ぐこと", () => {
    const session = restartPackingPuzzleSession(turned);

    expect(session).toEqual({ ...started, placeCount: 1, restartCount: 1 });
  });

  test("回しただけのピースがあれば戻せること", () => {
    const restartable = canRestartPackingPuzzleSession(
      tapPackingPuzzleSessionPiece(started, turnedIndex, 2_000),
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
      const restarted = restartPackingPuzzleSession(session);

      expect(restarted).toBe(session);
    },
  );
});

describe("クリアした session", () => {
  test("どの操作も受け付けないこと", () => {
    const tapped = tapPackingPuzzleSessionPiece(cleared, squareIndex, 62_000);
    const dropped = dropPackingPuzzleSessionPiece(
      cleared,
      squareIndex,
      { row: 9, column: 9 },
      62_000,
    );

    expect(tapped).toBe(cleared);
    expect(dropped).toBe(cleared);
  });
});

describe("getPackingPuzzleSessionResult", () => {
  test("始めからクリアまでの時間と計数を返すこと", () => {
    const result = getPackingPuzzleSessionResult(cleared);

    expect(result).toEqual({
      elapsedMs: 60_000,
      placeCount: 6,
      returnCount: 2,
      restartCount: 1,
    });
  });

  test("クリアするまでは null を返すこと", () => {
    const result = getPackingPuzzleSessionResult(placed);

    expect(result).toBeNull();
  });
});
