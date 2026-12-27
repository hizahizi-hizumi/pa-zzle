import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import {
  attemptShuttleParkingSessionExit,
  canRestartShuttleParkingSession,
  canUndoShuttleParkingSession,
  createShuttleParkingSession,
  getShuttleParkingSessionResult,
  isShuttleParkingSessionStuck,
  restartShuttleParkingSession,
  type ShuttleParkingSession,
  undoShuttleParkingSession,
} from "@/games/shuttle-parking/session/session";

// 4×4・上だけが開いている。待機枠は2つ。列は黄2・紫2・青2・赤2・黄2・赤2。青の車3は黄の車2の下に、紫の車5は赤の車4の下にある。
// - 車4（赤）から始め、赤を待たせたまま車2・5・3・0・1の順に出すと全員を送り出せる（先頭の黄2人は、青をふさぐ車2に乗せる）。
// - 先に車0（黄）を出すと、次に車4（赤）を出したところで手詰まりになる。
// - 先に車1（赤）を出すと、その場で手詰まりになる。
// - 車4を待たせているときの車1（赤）は、最後の枠を乗れない車で埋めるので出せない。
const problem: ShuttleParkingProblem = {
  lot: {
    size: 4,
    openSides: ["top"],
    cars: [
      { row: 0, column: 0, orientation: "vertical", capacity: 2, color: "c" },
      { row: 0, column: 1, orientation: "vertical", capacity: 2, color: "a" },
      { row: 0, column: 2, orientation: "vertical", capacity: 2, color: "c" },
      { row: 2, column: 2, orientation: "vertical", capacity: 2, color: "b" },
      { row: 0, column: 3, orientation: "vertical", capacity: 2, color: "a" },
      { row: 2, column: 3, orientation: "vertical", capacity: 2, color: "d" },
    ],
  },
  passengers: ["c", "c", "d", "d", "b", "b", "a", "a", "c", "c", "a", "a"],
  bayCount: 2,
};
const solution = [4, 2, 5, 3, 0, 1] as const;
const stuckOrder = [0, 4] as const;
const startedAt = 1_000;

function exitInOrder(
  session: ShuttleParkingSession,
  carIds: readonly number[],
  attemptedAt = startedAt + 10_000,
): ShuttleParkingSession {
  return carIds.reduce(
    (current, carId) =>
      attemptShuttleParkingSessionExit(current, carId, attemptedAt).session,
    session,
  );
}

describe("createShuttleParkingSession", () => {
  test("全部の車が駐車場にあるプレイ中の状態で始めること", () => {
    const session = createShuttleParkingSession(problem, startedAt);

    expect(session).toMatchObject({
      status: "playing",
      puzzleState: {
        parkedCarIds: [0, 1, 2, 3, 4, 5],
        waitingCars: [],
        boardedCount: 0,
      },
      exitCount: 0,
      blockedExitCount: 0,
      stuckCount: 0,
    });
  });

  test("乗客と座席が合わない問題を受け付けないこと", () => {
    function create() {
      return createShuttleParkingSession(
        { ...problem, passengers: ["a"] },
        startedAt,
      );
    }

    expect(create).toThrow(RangeError);
  });
});

describe("attemptShuttleParkingSessionExit", () => {
  describe("進路を塞がれた車の場合", () => {
    const session = createShuttleParkingSession(problem, startedAt);

    test("盤面を変えずに出られなかった回数を数えること", () => {
      const attempt = attemptShuttleParkingSessionExit(session, 3, startedAt);

      expect(attempt).toMatchObject({
        outcome: "blocked",
        reason: "path-blocked",
        blockerIds: [2],
      });
      expect(attempt.session.puzzleState).toBe(session.puzzleState);
      expect(attempt.session.blockedExitCount).toBe(1);
    });
  });

  describe("後で手詰まりになる車を出した場合", () => {
    const session = exitInOrder(
      createShuttleParkingSession(problem, startedAt),
      stuckOrder.slice(0, 1),
    );

    test("まだ出せる車があるうちは、手詰まりに数えないこと", () => {
      const isStuck = isShuttleParkingSessionStuck(session);

      expect(isStuck).toBe(false);
      expect(session.stuckCount).toBe(0);
    });

    test("出せる車が無くなったところで、手詰まりに数えること", () => {
      const stuck = exitInOrder(session, stuckOrder.slice(1));
      const isStuck = isShuttleParkingSessionStuck(stuck);

      expect(isStuck).toBe(true);
      expect(stuck.stuckCount).toBe(1);
    });
  });

  describe("先頭の乗客が乗れない車で最後の待機枠を埋める場合", () => {
    const session = exitInOrder(
      createShuttleParkingSession(problem, startedAt),
      [4],
    );

    test("盤面を変えず、出せなかった回数として数え、手詰まりにも出した数にも数えないこと", () => {
      const attempt = attemptShuttleParkingSessionExit(session, 1, startedAt);

      expect(attempt).toMatchObject({ outcome: "blocked", reason: "dead-end" });
      expect(attempt.session.puzzleState).toBe(session.puzzleState);
      expect(attempt.session).toMatchObject({
        blockedExitCount: 1,
        exitCount: 1,
        stuckCount: 0,
      });
    });
  });

  describe("最後の枠でなくても、出すとどの車を出しても枠が埋まって手詰まりになる場合", () => {
    // 赤の車2を出すと枠が1つ空いて残るが、次に出せる車（赤の車0・紫の車4・車2の下の紫の車3）はどれも、
    // 先頭の黄が乗れないまま最後の枠を埋める。
    const deadEndProblem: ShuttleParkingProblem = {
      lot: {
        size: 4,
        openSides: ["top"],
        cars: [
          {
            row: 0,
            column: 1,
            orientation: "vertical",
            capacity: 2,
            color: "a",
          },
          {
            row: 2,
            column: 1,
            orientation: "vertical",
            capacity: 2,
            color: "c",
          },
          {
            row: 0,
            column: 2,
            orientation: "vertical",
            capacity: 2,
            color: "a",
          },
          {
            row: 2,
            column: 2,
            orientation: "vertical",
            capacity: 2,
            color: "d",
          },
          {
            row: 0,
            column: 3,
            orientation: "vertical",
            capacity: 2,
            color: "d",
          },
          {
            row: 2,
            column: 3,
            orientation: "vertical",
            capacity: 2,
            color: "c",
          },
        ],
      },
      passengers: ["c", "c", "d", "d", "d", "d", "a", "a", "c", "c", "a", "a"],
      bayCount: 2,
    };
    const session = createShuttleParkingSession(deadEndProblem, startedAt);

    test("出させず、手詰まりにも出した数にも数えないこと", () => {
      const attempt = attemptShuttleParkingSessionExit(session, 2, startedAt);

      expect(attempt).toMatchObject({ outcome: "blocked", reason: "dead-end" });
      expect(attempt.session.puzzleState).toBe(session.puzzleState);
      expect(attempt.session).toMatchObject({ exitCount: 0, stuckCount: 0 });
    });
  });

  describe("待機枠が3つの場合", () => {
    const session = createShuttleParkingSession(
      { ...problem, bayCount: 3 },
      startedAt,
    );

    test("先に車0・4を出しても、まだ出せる車が残るので手詰まりに数えないこと", () => {
      const exited = exitInOrder(session, stuckOrder);

      expect(exited.stuckCount).toBe(0);
    });
  });

  describe("最後の車を出した場合", () => {
    const session = exitInOrder(
      createShuttleParkingSession(problem, startedAt),
      solution.slice(0, -1),
    );

    test("出した時刻でクリアにすること", () => {
      const attempt = attemptShuttleParkingSessionExit(
        session,
        solution.at(-1)!,
        startedAt + 30_000,
      );

      expect(attempt.outcome).toBe("exited");
      expect(attempt.session).toMatchObject({
        status: "cleared",
        clearedAt: startedAt + 30_000,
        exitCount: 6,
      });
    });
  });

  describe("クリアした後の場合", () => {
    const session = exitInOrder(
      createShuttleParkingSession(problem, startedAt),
      solution,
    );

    test("受け付けないこと", () => {
      const attempt = attemptShuttleParkingSessionExit(session, 0, startedAt);

      expect(attempt).toEqual({ outcome: "ignored", carId: 0, session });
    });
  });
});

describe("undoShuttleParkingSession", () => {
  const session = exitInOrder(
    createShuttleParkingSession(problem, startedAt),
    stuckOrder,
  );

  test("1台前の盤面に戻し、手詰まりの回数は残すこと", () => {
    const undone = undoShuttleParkingSession(session);

    expect(undone.puzzleState.parkedCarIds).toEqual([1, 2, 3, 4, 5]);
    expect(undone).toMatchObject({ undoCount: 1, stuckCount: 1 });
  });

  test("最初の盤面まで戻すと、それ以上戻せないこと", () => {
    const undone = undoShuttleParkingSession(
      undoShuttleParkingSession(session),
    );

    expect(undone.puzzleState.parkedCarIds).toEqual([0, 1, 2, 3, 4, 5]);
    expect(canUndoShuttleParkingSession(undone)).toBe(false);
  });

  test("戻してまた手詰まりになると、もう1回数えること", () => {
    const again = exitInOrder(
      undoShuttleParkingSession(session),
      stuckOrder.slice(1),
    );

    expect(again.stuckCount).toBe(2);
  });
});

describe("restartShuttleParkingSession", () => {
  describe("車を出した後の場合", () => {
    const session = exitInOrder(
      createShuttleParkingSession(problem, startedAt),
      [4, 2],
    );

    test("最初の盤面に戻し、時間と回数を残すこと", () => {
      const restarted = restartShuttleParkingSession(session);

      expect(restarted.puzzleState.parkedCarIds).toEqual([0, 1, 2, 3, 4, 5]);
      expect(restarted).toMatchObject({
        startedAt,
        exitCount: 2,
        restartCount: 1,
      });
    });
  });

  describe("最初の盤面の場合", () => {
    const session = createShuttleParkingSession(problem, startedAt);

    test("何もせず回数も数えないこと", () => {
      const restarted = restartShuttleParkingSession(session);

      expect(restarted).toBe(session);
      expect(canRestartShuttleParkingSession(session)).toBe(false);
    });
  });
});

describe("getShuttleParkingSessionResult", () => {
  test("プレイ中は結果を返さないこと", () => {
    const result = getShuttleParkingSessionResult(
      createShuttleParkingSession(problem, startedAt),
    );

    expect(result).toBeNull();
  });

  describe("手詰まりから最初の盤面に戻してクリアした場合", () => {
    const session = exitInOrder(
      restartShuttleParkingSession(
        exitInOrder(
          createShuttleParkingSession(problem, startedAt),
          stuckOrder,
        ),
      ),
      solution,
      startedAt + 20_000,
    );

    test("クリアまでの時間と回数を返すこと", () => {
      const result = getShuttleParkingSessionResult(session);

      expect(result).toEqual({
        elapsedMs: 20_000,
        exitCount: 8,
        blockedExitCount: 0,
        stuckCount: 1,
        undoCount: 0,
        restartCount: 1,
      });
    });
  });
});
