import type { LineConnectProblem } from "@/games/line-connect/problem/problem";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  beginLineConnectSessionStroke,
  cancelLineConnectSessionStroke,
  canRestartLineConnectSession,
  canUndoLineConnectSession,
  createLineConnectSession,
  endLineConnectSessionStroke,
  getLineConnectSessionResult,
  type LineConnectSession,
  moveLineConnectSessionSelection,
  releaseLineConnectSessionSelection,
  restartLineConnectSession,
  traceLineConnectSessionStroke,
  undoLineConnectSession,
} from "@/games/line-connect/session/session";

// レベル1の問題と同じ、横5マス・縦6マスの盤面。
const problem: LineConnectProblem = {
  board: parseLineConnectBoard([
    "AB...",
    "....B",
    ".CD..",
    "....C",
    "..D..",
    ".A...",
  ]),
};
const solution: readonly (readonly number[])[] = [
  [0, 5, 10, 15, 16, 21, 20, 25, 26],
  [1, 2, 3, 4, 9],
  [11, 6, 7, 8, 13, 14, 19],
  [12, 17, 18, 23, 24, 29, 28, 27, 22],
];
const line2 = solution[1]!;
const line2Detour = [1, 2, 7, 8, 9];

const startedAt = 1_000;
const operatedAt = 61_000;
const initial = createLineConnectSession(problem, startedAt);

function begin(
  session: LineConnectSession,
  cells: readonly number[],
): LineConnectSession {
  const [pressed, ...rest] = cells;
  return traceLineConnectSessionStroke(
    beginLineConnectSessionStroke(session, pressed!),
    rest.map((to, index) => ({
      from: cells[index]!,
      to,
      horizontalFirst: true,
    })),
    operatedAt,
  ).session;
}

function draw(
  session: LineConnectSession,
  ...paths: readonly (readonly number[])[]
): LineConnectSession {
  return paths.reduce(
    (current, path) =>
      endLineConnectSessionStroke(begin(current, path), operatedAt).session,
    session,
  );
}

describe("createLineConnectSession", () => {
  test("線の無い盤面と0の計数で始めること", () => {
    const session = createLineConnectSession(problem, startedAt);

    expect(session).toMatchObject({
      status: "playing",
      puzzleState: {
        lines: [
          [[], []],
          [[], []],
          [[], []],
          [[], []],
        ],
        bastings: [],
        stroke: null,
        selectedCell: null,
      },
      startedAt,
      clearedAt: null,
      rerouteCount: 0,
      undoCount: 0,
      restartCount: 0,
      inputCount: 0,
      history: [],
    });
  });
});

describe("endLineConnectSessionStroke", () => {
  test("押してから離すまでを、待ったの1回分として残すこと", () => {
    const session = draw(initial, [0, 5, 10, 15]);

    expect(session.puzzleState.lines[0]).toEqual([[0, 5, 10, 15], []]);
    expect(session.history).toEqual([
      { lines: initial.puzzleState.lines, bastings: [] },
    ]);
    expect(session.inputCount).toBe(1);
  });

  test("下書きの線だけを引いた操作は、待ったの1回分に残し、線が変わった操作には数えないこと", () => {
    const session = draw(initial, [6, 7, 8]);

    expect(session.puzzleState.bastings).toEqual([[6, 7, 8]]);
    expect(session.history).toHaveLength(1);
    expect(session.inputCount).toBe(0);
  });

  test("下書きの線に沿って動いただけの操作は、履歴を増やさないこと", () => {
    const basted = draw(initial, [6, 7, 8]);
    const session = draw(basted, [7, 6]);

    expect(session.puzzleState.bastings).toBe(basted.puzzleState.bastings);
    expect(session.history).toHaveLength(1);
  });

  test("なぞっている間は、履歴も操作の数も増やさないこと", () => {
    const session = begin(initial, [0, 5, 10]);

    expect(session.history).toEqual([]);
    expect(session.inputCount).toBe(0);
  });

  test("押しただけの操作は、履歴も操作の数も増やさないこと", () => {
    const session = draw(initial, [0]);

    expect(session.puzzleState.selectedCell).toBe(0);
    expect(session.history).toEqual([]);
    expect(session.inputCount).toBe(0);
  });

  test("つながった線の途中で分けて引いた側も、待ったの1回分として残すこと", () => {
    const connected = draw(initial, line2);
    const session = draw(connected, [3, 8]);

    expect(session.puzzleState.lines[1]).toEqual([
      [1, 2, 3, 8],
      [9, 4],
    ]);
    expect(session.history).toEqual([
      { lines: initial.puzzleState.lines, bastings: [] },
      { lines: connected.puzzleState.lines, bastings: [] },
    ]);
  });
});

describe("moveLineConnectSessionSelection", () => {
  test("選んだ線を矢印の向きへ1マス延ばすと、1回の操作として残すこと", () => {
    const { session } = moveLineConnectSessionSelection(
      draw(initial, [0]),
      "down",
      operatedAt,
    );

    expect(session.puzzleState.lines[0]).toEqual([[0, 5], []]);
    expect(session.inputCount).toBe(1);
  });

  test("ほかの丸へは進めず、session を変えずに理由を返すこと", () => {
    const selected = draw(initial, [0]);
    const change = moveLineConnectSessionSelection(
      selected,
      "right",
      operatedAt,
    );

    expect(change.session).toBe(selected);
    expect(change.blockedStep).toEqual({ cell: 1, reason: "other-terminal" });
  });
});

describe("cancelLineConnectSessionStroke", () => {
  test("なぞる前の盤面に戻し、操作として残さないこと", () => {
    const drawn = draw(initial, line2);
    const cancelled = cancelLineConnectSessionStroke(
      begin(drawn, [11, 6, 7, 2]),
    );

    expect(cancelled).toEqual(drawn);
  });
});

describe("releaseLineConnectSessionSelection", () => {
  test("線と計数を変えずに選びを外すこと", () => {
    const drawn = draw(initial, [0, 5]);
    const released = releaseLineConnectSessionSelection(drawn);

    expect(released.puzzleState.selectedCell).toBeNull();
    expect(released.puzzleState.lines).toBe(drawn.puzzleState.lines);
    expect(released.inputCount).toBe(1);
  });
});

describe("rerouteCount", () => {
  const connected = draw(initial, line2);
  const cases = [
    ["初めてつないだ線", connected, 0],
    ["別の道筋でつなぎ直した線", draw(connected, line2Detour), 1],
    [
      "別の道筋でつなぎ直した後、初めの道筋でつなぎ直した線",
      draw(connected, line2Detour, line2),
      2,
    ],
    [
      "反対の丸から同じ道筋でつなぎ直した線",
      draw(connected, line2.toReversed()),
      0,
    ],
    [
      "つないだ後に縮めて、同じ道筋でつなぎ直した線",
      draw(connected, [1, 2], line2),
      0,
    ],
    [
      "両方の丸から引いて、同じ道筋でつなぎ直した線",
      draw(connected, [1, 2], [9, 4, 3, 2]),
      0,
    ],
    [
      "途中で分けて、別の道筋でつなぎ直した線",
      draw(connected, [3, 8, 7, 2]),
      1,
    ],
    [
      "つないだ線の隣に、下書きの線を引いて消した盤面",
      draw(connected, [6, 7, 8], [8, 7, 6]),
      0,
    ],
    ["つなぐ前に道筋を変えた線", draw(initial, [1, 2, 7], line2), 0],
    [
      "つなぎ終えた線を横切って引き直した線と、横切られて別の道筋にした線",
      draw(initial, line2Detour, [11, 16, 17, 18, 19], solution[2]!, line2),
      2,
    ],
    [
      "ほかの線に切られた後、別の道筋でつないだ線",
      draw(connected, [11, 6, 7, 2], [11, 6], line2Detour),
      1,
    ],
    [
      "盤面を戻した後、別の道筋でつないだ線",
      draw(restartLineConnectSession(connected), line2Detour),
      1,
    ],
    [
      "待ったで消した後、別の道筋でつないだ線",
      draw(undoLineConnectSession(connected), line2Detour),
      1,
    ],
    [
      "別の道筋にした後、待ったで元の道筋に戻した線",
      undoLineConnectSession(draw(connected, line2Detour)),
      1,
    ],
    [
      "待ったで元の道筋に戻してから、ほかの線をつないだ盤面",
      draw(undoLineConnectSession(draw(connected, line2Detour)), solution[0]!),
      1,
    ],
  ] as const;

  test.each(cases)("%sを数えること", (_, session, expected) => {
    const { rerouteCount } = session;

    expect(rerouteCount).toBe(expected);
  });
});

describe("undoLineConnectSession", () => {
  test("ほかの線を切った操作の前の盤面に戻し、回数を数えること", () => {
    const drawn = draw(initial, line2);
    const undone = undoLineConnectSession(draw(drawn, [11, 6, 7, 2]));

    expect(undone.puzzleState.lines).toEqual(drawn.puzzleState.lines);
    expect(undone.undoCount).toBe(1);
  });

  test("線の続きになった下書きの線を、待ったで元の下書きの線に戻すこと", () => {
    const basted = draw(initial, [6, 7, 8]);
    const undone = undoLineConnectSession(draw(basted, [1, 6]));

    expect(undone.puzzleState).toMatchObject({
      lines: basted.puzzleState.lines,
      bastings: [[6, 7, 8]],
    });
  });

  test("両方の丸から引いた線を、後に引いた側から1つずつ戻すこと", () => {
    const oneSide = draw(initial, [1, 2]);
    const undone = undoLineConnectSession(draw(oneSide, [9, 4]));

    expect(undone.puzzleState.lines[1]).toEqual([[1, 2], []]);
    expect(undone.puzzleState.selectedCell).toBe(9);
  });

  test("戻す操作が無ければ、同じ session を返すこと", () => {
    const undone = undoLineConnectSession(initial);

    expect(undone).toBe(initial);
  });
});

describe("restartLineConnectSession", () => {
  test("線と履歴を消し、開始時刻と計数を残すこと", () => {
    const drawn = draw(initial, line2, line2Detour);
    const restarted = restartLineConnectSession(drawn);

    expect(restarted.puzzleState).toEqual(initial.puzzleState);
    expect(restarted).toMatchObject({
      startedAt,
      history: [],
      rerouteCount: 1,
      inputCount: 2,
      restartCount: 1,
    });
  });

  test("下書きの線だけを引いた盤面も、最初の盤面に戻すこと", () => {
    const restarted = restartLineConnectSession(draw(initial, [6, 7, 8]));

    expect(restarted.puzzleState).toEqual(initial.puzzleState);
    expect(restarted.restartCount).toBe(1);
  });

  test("線の無い盤面では、同じ session を返すこと", () => {
    const restarted = restartLineConnectSession(initial);

    expect(restarted).toBe(initial);
  });
});

describe("canUndoLineConnectSession / canRestartLineConnectSession", () => {
  const cases = [
    ["始めたばかりの盤面", initial, false, false],
    ["線を引いた盤面", draw(initial, [0, 5]), true, true],
    ["線を引いて消した盤面", draw(initial, [0, 5], [5, 0]), true, false],
    ["クリアした盤面", draw(initial, ...solution), false, false],
  ] as const;

  test.each(cases)(
    "%sで待ったと盤面を戻すを使えるか判定すること",
    (_, session, expectedUndo, expectedRestart) => {
      const canUndo = canUndoLineConnectSession(session);
      const canRestart = canRestartLineConnectSession(session);

      expect([canUndo, canRestart]).toEqual([expectedUndo, expectedRestart]);
    },
  );
});

describe("全部つないで全部のマスを埋めた場合", () => {
  const beforeLast = draw(initial, ...solution.slice(0, -1));
  const cleared = begin(beforeLast, solution.at(-1)!);

  test("最後の丸に入ったときにクリアになること", () => {
    const { status, clearedAt } = cleared;

    expect(status).toBe("cleared");
    expect(clearedAt).toBe(operatedAt);
  });

  test("クリアまでの事実を結果として返すこと", () => {
    const result = getLineConnectSessionResult(cleared);

    expect(result).toEqual({
      elapsedMs: 60_000,
      rerouteCount: 0,
      undoCount: 0,
      restartCount: 0,
      inputCount: 4,
    });
  });

  test("続く操作で盤面を変えないこと", () => {
    const after = draw(cleared, [0, 5]);

    expect(after).toBe(cleared);
  });
});

describe("近道で全部つないでマスが余った場合", () => {
  const session = draw(initial, ...solution.slice(0, -1), [12, 17, 22]);

  test("クリアにならず、結果も返さないこと", () => {
    const result = getLineConnectSessionResult(session);

    expect(session.status).toBe("playing");
    expect(result).toBeNull();
  });
});
