import type { ShikakuProblem } from "@/games/shikaku/problem/problem";
import {
  parseShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import {
  canRestartShikakuSession,
  canUndoShikakuSession,
  createShikakuRectangleViews,
  createShikakuSession,
  drawShikakuSessionRectangle,
  getShikakuSessionResult,
  removeShikakuSessionRectangle,
  restartShikakuSession,
  type ShikakuSession,
  undoShikakuSession,
} from "@/games/shikaku/session/session";

/**
 * ```
 * 4 . 2
 * . . .
 * . 3 .
 * ```
 * 答えは左上の 2×2、右端の縦2マス、いちばん下の横3マスだけ。
 */
const problem: ShikakuProblem = {
  board: parseShikakuBoard(["4.2", "...", ".3."]),
};
const square = { top: 0, left: 0, height: 2, width: 2 };
const rightEdge = { top: 0, left: 2, height: 2, width: 1 };
const bottomRow = { top: 2, left: 0, height: 1, width: 3 };
/** 2の数字に合うが、答えではない四角。 */
const misplaced = { top: 0, left: 1, height: 1, width: 2 };
/** 数字が2つ入って決まりに反し、`square` と `rightEdge` に重なる四角。 */
const violating = { top: 0, left: 0, height: 1, width: 3 };

function drawAll(
  session: ShikakuSession,
  rectangles: readonly ShikakuRectangle[],
  operatedAt = 200,
): ShikakuSession {
  return rectangles.reduce(
    (current, rectangle) =>
      drawShikakuSessionRectangle(current, rectangle, operatedAt),
    session,
  );
}

const session = createShikakuSession(problem, 100);
const twoDrawn = drawAll(session, [square, rightEdge]);
const cleared = drawAll(session, [square, rightEdge, bottomRow], 5_100);

describe("createShikakuSession", () => {
  test("何も引いていない盤面からプレイを始めること", () => {
    const result = createShikakuSession(problem, 100);

    expect(result.status).toBe("playing");
    expect(result.puzzleState).toEqual([]);
    expect(result.startedAt).toBe(100);
  });
});

describe("drawShikakuSessionRectangle", () => {
  test("重なる四角を消して新しい四角を引いても、1手と数えること", () => {
    const result = drawShikakuSessionRectangle(twoDrawn, violating, 300);

    expect(result.puzzleState).toEqual([violating]);
    expect(result.moveCount).toBe(3);
  });

  test("余りなく切り分けて全部が決まりに合うと、クリアして終了時刻を記録すること", () => {
    const result = drawShikakuSessionRectangle(twoDrawn, bottomRow, 5_100);

    expect(result.status).toBe("cleared");
    expect(result.clearedAt).toBe(5_100);
  });

  const ignoredCases = [
    ["もうある四角と同じ四角", twoDrawn, square],
    ["クリアした後の四角", cleared, violating],
  ] as const;

  test.each(ignoredCases)(
    "%s は受け付けず、受け取った session をそのまま返すこと",
    (_, before, rectangle) => {
      const result = drawShikakuSessionRectangle(before, rectangle, 6_000);

      expect(result).toBe(before);
    },
  );
});

describe("removeShikakuSessionRectangle", () => {
  test("押したマスの四角を消して、1手と数えること", () => {
    const result = removeShikakuSessionRectangle(twoDrawn, 4);

    expect(result.puzzleState).toEqual([rightEdge]);
    expect(result.moveCount).toBe(3);
  });

  const ignoredCases = [
    ["四角の無いマス", twoDrawn, 8],
    ["クリアした後のマス", cleared, 0],
  ] as const;

  test.each(ignoredCases)(
    "%s では、受け取った session をそのまま返すこと",
    (_, before, cellIndex) => {
      const result = removeShikakuSessionRectangle(before, cellIndex);

      expect(result).toBe(before);
    },
  );
});

describe("undoShikakuSession", () => {
  const overdrawn = drawAll(twoDrawn, [violating]);
  const removed = removeShikakuSessionRectangle(twoDrawn, 0);

  test("重ねて引いて消えた四角を、1回で全部戻すこと", () => {
    const result = undoShikakuSession(overdrawn);

    expect(result.puzzleState).toEqual([square, rightEdge]);
    expect(result.undoCount).toBe(1);
    expect(result.moveCount).toBe(3);
  });

  test("押して消した四角を戻すこと", () => {
    const result = undoShikakuSession(removed);

    expect(result.puzzleState).toEqual([square, rightEdge]);
  });

  const ignoredCases = [
    ["まだ何もしていない", session],
    ["クリアした後の", cleared],
  ] as const;

  test.each(ignoredCases)("%s session をそのまま返すこと", (_, before) => {
    const result = undoShikakuSession(before);

    expect(result).toBe(before);
  });
});

describe("canUndoShikakuSession", () => {
  const cases = [
    ["四角を引いた", twoDrawn, true],
    ["まだ何もしていない", session, false],
    ["盤面を戻した直後の", restartShikakuSession(twoDrawn), false],
    ["クリアした後の", cleared, false],
  ] as const;

  test.each(cases)(
    "%s session で待ったを使えるか判定すること",
    (_, before, expected) => {
      const result = canUndoShikakuSession(before);

      expect(result).toBe(expected);
    },
  );
});

describe("restartShikakuSession", () => {
  test("四角を全部消し、時刻と手の数を続けたまま、戻した回数を数えること", () => {
    const result = restartShikakuSession(twoDrawn);

    expect(result).toMatchObject({
      puzzleState: [],
      startedAt: 100,
      moveCount: 2,
      restartCount: 1,
    });
  });

  const ignoredCases = [
    ["何も引いていない", session],
    ["クリアした後の", cleared],
  ] as const;

  test.each(ignoredCases)("%s session をそのまま返すこと", (_, before) => {
    const result = restartShikakuSession(before);

    expect(result).toBe(before);
  });
});

describe("canRestartShikakuSession", () => {
  const cases = [
    ["四角を引いた", twoDrawn, true],
    ["何も引いていない", session, false],
    ["クリアした後の", cleared, false],
  ] as const;

  test.each(cases)(
    "%s session で盤面を戻せるか判定すること",
    (_, before, expected) => {
      const result = canRestartShikakuSession(before);

      expect(result).toBe(expected);
    },
  );
});

describe("getShikakuSessionResult", () => {
  function clear(before: ShikakuSession): ShikakuSession {
    return drawAll(before, [square, rightEdge, bottomRow], 5_100);
  }

  test("クリアするまでは結果を返さないこと", () => {
    const result = getShikakuSessionResult(session);

    expect(result).toBeNull();
  });

  test("クリアの時刻までの事実を返すこと", () => {
    const result = getShikakuSessionResult(cleared);

    expect(result).toEqual({
      elapsedMs: 5_000,
      misplacedRectangleCount: 0,
      moveCount: 3,
      restartCount: 0,
      undoCount: 0,
    });
  });

  const misplacedSession = drawAll(session, [misplaced]);
  const misplacedCases = [
    ["置き違いを重ねて引いて消した", clear(misplacedSession), 1],
    [
      "置き違いを押して消した",
      clear(removeShikakuSessionRectangle(misplacedSession, 1)),
      1,
    ],
    [
      "置き違いを待ったで消した",
      clear(undoShikakuSession(misplacedSession)),
      1,
    ],
    [
      "置き違いを盤面を戻すで消した",
      clear(restartShikakuSession(misplacedSession)),
      1,
    ],
    [
      "同じ置き違いを2度引いた",
      clear(drawAll(misplacedSession, [square, misplaced])),
      1,
    ],
    ["決まりに反した四角を引いた", clear(drawAll(session, [violating])), 0],
    [
      "正しい四角を巻き添えで消してから引き直した",
      clear(drawAll(twoDrawn, [violating])),
      0,
    ],
  ] as const;

  test.each(misplacedCases)(
    "%s プレイの置き違いを数えること",
    (_, before, expected) => {
      const result = getShikakuSessionResult(before);

      expect(result?.misplacedRectangleCount).toBe(expected);
    },
  );
});

describe("createShikakuRectangleViews", () => {
  test("四角ごとに、決まりに合っているかを添えること", () => {
    const views = createShikakuRectangleViews(problem.board, [
      bottomRow,
      violating,
    ]);

    expect(views).toEqual([
      { rectangle: bottomRow, fitting: true },
      { rectangle: violating, fitting: false },
    ]);
  });
});
