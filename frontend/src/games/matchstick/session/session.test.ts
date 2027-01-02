import type { MatchstickProblem } from "@/games/matchstick/problem/problem";
import {
  type MatchstickPlace,
  matchstickDigitSlots,
  matchstickOperatorSlots,
} from "@/games/matchstick/puzzle/board";
import {
  createMatchstickBoard,
  readMatchstickEquation,
} from "@/games/matchstick/puzzle/equation";
import {
  canRestartMatchstickSession,
  createMatchstickSession,
  getMatchstickSessionResult,
  type MatchstickSession,
  moveMatchstickInSession,
  restartMatchstickSession,
} from "@/games/matchstick/session/session";

/** 「＋」の縦の棒と、2の右上の棒を動かすと、7-1=6 になる。 */
const problem: MatchstickProblem = {
  startBoard: createMatchstickBoard("7+1=2"),
  moveLimit: 2,
};
const plusVertical: MatchstickPlace = {
  cellIndex: 1,
  slot: matchstickOperatorSlots.indexOf("vertical"),
};
const sevenMiddle: MatchstickPlace = {
  cellIndex: 0,
  slot: matchstickDigitSlots.indexOf("middle"),
};
const twoUpperLeft: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("upper-left"),
};
const twoUpperRight: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("upper-right"),
};
const twoLowerRight: MatchstickPlace = {
  cellIndex: 4,
  slot: matchstickDigitSlots.indexOf("lower-right"),
};

const initial = createMatchstickSession(problem, 1_000);

function move(
  session: MatchstickSession,
  ...moves: readonly (readonly [MatchstickPlace, MatchstickPlace])[]
): MatchstickSession {
  return moves.reduce(
    (current, [stick, destination], index) =>
      moveMatchstickInSession(
        current,
        stick,
        destination,
        2_000 + index * 1_000,
      ),
    session,
  );
}

const halfMoved = move(initial, [plusVertical, twoUpperLeft]);
const missed = move(halfMoved, [twoUpperRight, sevenMiddle]);
const cleared = move(
  initial,
  [plusVertical, twoUpperLeft],
  [twoUpperRight, twoLowerRight],
);

describe("moveMatchstickInSession", () => {
  test("正しい式になったら、クリアにして終了時刻を決めること", () => {
    const equation = readMatchstickEquation(cleared.puzzleState);

    expect(equation).toBe("7-1=6");
    expect(cleared).toMatchObject({ status: "cleared", clearedAt: 3_000 });
  });

  test("クリアした後は、同じ session を返すこと", () => {
    const moved = move(cleared, [twoUpperLeft, plusVertical]);

    expect(moved).toBe(cleared);
  });

  test("持ち上げる前の場所に置いたら、同じ session を返すこと", () => {
    const moved = move(missed, [sevenMiddle, sevenMiddle]);

    expect(moved).toBe(missed);
  });

  const missedPlacementCases = [
    ["本数を残して置く", initial, [[plusVertical, twoUpperLeft]], 0],
    ["本数を使い切って間違える", halfMoved, [[twoUpperRight, sevenMiddle]], 1],
    [
      "使い切った後に、別の間違った場所へ置き直す",
      missed,
      [
        [sevenMiddle, twoUpperRight],
        [twoUpperRight, sevenMiddle],
      ],
      2,
    ],
    ["間違えた後に、正しく置き直す", missed, [[sevenMiddle, twoLowerRight]], 1],
    ["一度も外さずに直す", halfMoved, [[twoUpperRight, twoLowerRight]], 0],
  ] as const;

  test.each(missedPlacementCases)(
    "%sと、外した置き方の回数が合うこと",
    (_, session, moves, expected) => {
      const { missedPlacementCount } = move(session, ...moves);

      expect(missedPlacementCount).toBe(expected);
    },
  );
});

describe("restartMatchstickSession", () => {
  test("始めの式に戻し、時刻と外した置き方の回数を残すこと", () => {
    const restarted = restartMatchstickSession(missed);

    expect(restarted).toEqual({ ...initial, missedPlacementCount: 1 });
  });

  const unrestartableSessions = [
    ["まだ動かしていない", initial],
    ["動かした棒を元に戻した", move(halfMoved, [twoUpperLeft, plusVertical])],
    ["クリアした", cleared],
  ] as const;

  test.each(unrestartableSessions)(
    "%s盤面では、何もしないこと",
    (_, session) => {
      const restarted = restartMatchstickSession(session);
      const restartable = canRestartMatchstickSession(session);

      expect(restarted).toBe(session);
      expect(restartable).toBe(false);
    },
  );
});

describe("getMatchstickSessionResult", () => {
  test("クリアしたプレイの時間と、外した置き方の回数を返すこと", () => {
    const result = getMatchstickSessionResult(
      move(missed, [sevenMiddle, twoLowerRight]),
    );

    expect(result).toEqual({ elapsedMs: 1_000, missedPlacementCount: 1 });
  });

  test("クリアしていないプレイでは null を返すこと", () => {
    const result = getMatchstickSessionResult(missed);

    expect(result).toBeNull();
  });
});
