import type { ShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import {
  attemptShuttleParkingSessionExit,
  canRestartShuttleParkingSession,
  canUndoShuttleParkingSession,
  createShuttleParkingSession,
  findShuttleParkingTrapRewind,
  getShuttleParkingSessionResult,
  isShuttleParkingSessionStuck,
  restartShuttleParkingSession,
  rewindShuttleParkingSessionBeforeTrap,
  type ShuttleParkingSession,
  undoShuttleParkingSession,
} from "@/games/shuttle-parking/session/session";

// 4×4・上だけが開いている。待機枠は2つ。列は黄2・緑2・青2・赤2・黄2・赤2。青の車3は黄の車2の下に、緑の車5は赤の車4の下にある。
// - 車4（赤）から始め、赤を待たせたまま車2・5・3・0・1の順に出すと全員を送り出せる（先頭の黄2人は、青をふさぐ車2に乗せる）。
// - 先に車0（黄）を出すと、黄2人は乗れるが、後で青の車3を出すとき、上の車2を待たせる枠が赤の車4と合わせて足りなくなる
//   （罠。出した後も車4を出せる）。
// - 先に車1（赤）を出すと、次にどの車を出してもすぐ詰む（出した直後に出せる車が無い手で、罠に数えない）。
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
const trapCarId = 0;
const stuckAtOnceCarId = 1;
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
      trapCount: 0,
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

  describe("全員を送り出せなくなる車を出した場合", () => {
    const session = createShuttleParkingSession(problem, startedAt);

    test("罠に入った回数と、その手が何手目だったかを数えること", () => {
      const attempt = attemptShuttleParkingSessionExit(
        session,
        trapCarId,
        startedAt,
      );

      expect(attempt.outcome).toBe("exited");
      expect(attempt.session).toMatchObject({
        trapCount: 1,
        trapMoveNumbers: [1],
      });
      expect(isShuttleParkingSessionStuck(attempt.session)).toBe(false);
    });
  });

  describe("出した直後に、出せる車が無くなる車を出した場合", () => {
    const session = createShuttleParkingSession(problem, startedAt);

    test("出すが、押した瞬間に詰むのが見える手なので罠に数えないこと", () => {
      const attempt = attemptShuttleParkingSessionExit(
        session,
        stuckAtOnceCarId,
        startedAt,
      );

      expect(attempt.outcome).toBe("exited");
      expect(attempt.session).toMatchObject({
        trapCount: 0,
        trapMoveNumbers: [],
      });
      expect(isShuttleParkingSessionStuck(attempt.session)).toBe(true);
    });
  });

  describe("先頭の乗客が乗れない車で最後の待機枠を埋める場合", () => {
    const session = exitInOrder(
      createShuttleParkingSession(problem, startedAt),
      [4],
    );

    test("盤面を変えず、出せなかった回数として数え、罠にも出した数にも数えないこと", () => {
      const attempt = attemptShuttleParkingSessionExit(session, 1, startedAt);

      expect(attempt).toMatchObject({ outcome: "blocked", reason: "dead-end" });
      expect(attempt.session.puzzleState).toBe(session.puzzleState);
      expect(attempt.session).toMatchObject({
        blockedExitCount: 1,
        exitCount: 1,
        trapCount: 0,
      });
    });
  });

  describe("最後の枠でなくても、出すとどの車を出しても枠が埋まって詰む場合", () => {
    // 赤の車2を出すと枠が1つ空いて残るが、次に出せる車（赤の車0・緑の車4・車2の下の緑の車3）はどれも、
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

    test("出させず、罠にも出した数にも数えないこと", () => {
      const attempt = attemptShuttleParkingSessionExit(session, 2, startedAt);

      expect(attempt).toMatchObject({ outcome: "blocked", reason: "dead-end" });
      expect(attempt.session.puzzleState).toBe(session.puzzleState);
      expect(attempt.session).toMatchObject({ exitCount: 0, trapCount: 0 });
    });
  });

  describe("待機枠が3つの場合", () => {
    const session = createShuttleParkingSession(
      { ...problem, bayCount: 3 },
      startedAt,
    );

    test("先に車0を出しても、車2をどかす枠が残るので罠に数えないこと", () => {
      const attempt = attemptShuttleParkingSessionExit(
        session,
        trapCarId,
        startedAt,
      );

      expect(attempt.session.trapCount).toBe(0);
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
  const session = exitInOrder(createShuttleParkingSession(problem, startedAt), [
    trapCarId,
  ]);

  test("1台前の盤面に戻し、罠の回数は残すこと", () => {
    const undone = undoShuttleParkingSession(session);

    expect(undone.puzzleState.parkedCarIds).toEqual([0, 1, 2, 3, 4, 5]);
    expect(undone).toMatchObject({ undoCount: 1, trapCount: 1 });
    expect(canUndoShuttleParkingSession(undone)).toBe(false);
  });

  test("戻して同じ盤面から同じ車をもう一度出しても、罠の回数を増やさないこと", () => {
    const again = exitInOrder(undoShuttleParkingSession(session), [trapCarId]);

    expect(again.trapCount).toBe(1);
  });

  test("盤面を戻して同じ罠に入っても、罠の回数を増やさないこと", () => {
    const again = exitInOrder(restartShuttleParkingSession(session), [
      trapCarId,
    ]);

    expect(again.trapCount).toBe(1);
  });
});

describe("rewindShuttleParkingSessionBeforeTrap", () => {
  describe("罠に入ってから何台か出して詰んだ場合", () => {
    // 車0の後に車4・車2と出すと、黄の車3を待たせる枠が無く詰む。
    const session = exitInOrder(
      createShuttleParkingSession(problem, startedAt),
      [trapCarId, 4, 2],
    );

    test("全員を送り出せる最も新しい盤面と、そこから出した罠の車を示すこと", () => {
      expect(isShuttleParkingSessionStuck(session)).toBe(true);
      expect(findShuttleParkingTrapRewind(session)).toEqual({
        index: 0,
        trapCarId,
      });
    });

    test("何台戻しても待った1回と数え、罠の回数は変えないこと", () => {
      const rewound = rewindShuttleParkingSessionBeforeTrap(session);

      expect(rewound.puzzleState.parkedCarIds).toEqual([0, 1, 2, 3, 4, 5]);
      expect(rewound).toMatchObject({ undoCount: 1, trapCount: 1 });
      expect(isShuttleParkingSessionStuck(rewound)).toBe(false);
    });
  });

  describe("全員を送り出せる盤面の場合", () => {
    const session = exitInOrder(
      createShuttleParkingSession(problem, startedAt),
      [4],
    );

    test("戻し先を示さず、session を変えないこと", () => {
      expect(findShuttleParkingTrapRewind(session)).toBeNull();
      expect(rewindShuttleParkingSessionBeforeTrap(session)).toBe(session);
    });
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

  describe("罠に入って待ったで戻してからクリアした場合", () => {
    const session = exitInOrder(
      undoShuttleParkingSession(
        exitInOrder(createShuttleParkingSession(problem, startedAt), [
          trapCarId,
        ]),
      ),
      solution,
      startedAt + 20_000,
    );

    test("クリアまでの時間と回数を返すこと", () => {
      const result = getShuttleParkingSessionResult(session);

      expect(result).toEqual({
        elapsedMs: 20_000,
        exitCount: 7,
        blockedExitCount: 0,
        trapCount: 1,
        trapMoveNumbers: [1],
        undoCount: 1,
        restartCount: 0,
      });
    });
  });
});
