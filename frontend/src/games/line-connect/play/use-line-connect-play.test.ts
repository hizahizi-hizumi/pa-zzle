import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import {
  _private,
  useLineConnectPlay,
} from "@/games/line-connect/play/use-line-connect-play";
import {
  LINE_CONNECT_GENERATOR_VERSION,
  type LineConnectProblemIdentity,
} from "@/games/line-connect/problem/problem";
import type { LineConnectPooledProblem } from "@/games/line-connect/problem/problem-pool";
import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  createConnectedLineConnectLine,
  type LineConnectLine,
  type LineConnectLines,
} from "@/games/line-connect/puzzle/state";
import type { LineConnectSession } from "@/games/line-connect/session/session";
import {
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";

const { createPlayState } = _private;

const difficulty = "1";
const identity: LineConnectProblemIdentity = {
  generatorVersion: LINE_CONNECT_GENERATOR_VERSION,
  seed: "seed",
  conditions: {
    width: 5,
    height: 6,
    lineCount: 4,
    readingDepthLimit: 6,
    deepeningStepCount: 0,
  },
};
const problemId = createProblemId(identity);
const board = parseLineConnectBoard([
  "AB...",
  "....B",
  ".CD..",
  "....C",
  "..D..",
  ".A...",
]);
const initial: LineConnectPooledProblem = {
  problem: { board },
  identity,
  workload: {
    cellCount: 30,
    lineCount: 4,
    readingCount: 0,
    lookaheadCount: 0,
  },
};
const solution: readonly (readonly number[])[] = [
  [0, 5, 10, 15, 16, 21, 20, 25, 26],
  [1, 2, 3, 4, 9],
  [11, 6, 7, 8, 13, 14, 19],
  [12, 17, 18, 23, 24, 29, 28, 27, 22],
];

const none: LineConnectLine = [[], []];

type HookResult = { current: ReturnType<typeof useLineConnectPlay> };

function renderPlay(
  lines?: LineConnectLines,
  overrides: Partial<LineConnectSession> = {},
): HookResult {
  if (lines) {
    const state = createPlayState(initial, Date.now());
    savePlayState("line-connect", problemId, {
      ...state,
      session: {
        ...state.session,
        puzzleState: {
          lines,
          bastings: [],
          stroke: null,
          selectedCell: null,
        },
        ...overrides,
      },
    });
  }
  return renderHook(() =>
    useLineConnectPlay(difficulty, initial, undefined, problemId),
  ).result;
}

function press(result: HookResult, cells: readonly number[]): void {
  const [pressed, ...rest] = cells;
  result.current.beginStroke(pressed!);
  result.current.traceStroke(
    rest.map((to, index) => ({
      from: cells[index]!,
      to,
      horizontalFirst: true,
    })),
  );
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useLineConnectPlay", () => {
  describe("線の無い盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay();
    });

    test("待ったと盤面を戻すを使えない、評価の無いプレイで始まること", () => {
      const {
        progress,
        canUndo,
        canRestart,
        result: playResult,
      } = result.current;

      expect(progress).toBe("playing");
      expect([canUndo, canRestart]).toEqual([false, false]);
      expect(playResult).toBeNull();
    });

    test("1回のなぞりで何マスも移っても、線が続き、延びたことを知らせること", () => {
      act(() => press(result, [0, 5, 10]));
      act(() => result.current.endStroke());

      expect(result.current.drawing.lines[0]).toEqual([[0, 5, 10], []]);
      expect(result.current.notice).toMatchObject({
        change: "extended",
        line: 0,
        head: 10,
      });
    });

    test("なぞりが取り消されると、なぞる前の盤面へ戻ること", () => {
      act(() => press(result, [0, 5, 10]));
      act(() => result.current.cancelStroke());

      expect(result.current.drawing.lines[0]).toEqual(none);
      expect(result.current.canUndo).toBe(false);
    });

    test("ほかの丸へ入ろうとするたびに、別の知らせを返すこと", () => {
      act(() => press(result, [0, 1]));
      const first = result.current.notice;
      act(() => press(result, [0, 1]));
      const second = result.current.notice;

      expect(first).toMatchObject({ change: "blocked", cell: 1 });
      expect(second?.id).toBeGreaterThan(first!.id);
    });

    test("なぞっている途中の線を残さずに保存すること", () => {
      act(() => press(result, [0, 5, 10]));
      const saved = restorePlayState(
        "line-connect",
        problemId,
        () => createPlayState(initial, 1),
        {
          createHistoryEntry: ({ puzzleState: { lines, bastings } }) => ({
            lines,
            bastings,
          }),
        },
      );

      expect(saved.session.puzzleState.stroke).toBeNull();
      expect(saved.session.puzzleState.lines[0]).toEqual(none);
    });
  });

  describe("線を引いた盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay([[[0, 5], []], none, none, none], {
        history: [{ lines: [none, none, none, none], bastings: [] }],
      });
    });

    test("待ったで1つ前の盤面に戻し、回数と知らせを出すこと", () => {
      act(() => result.current.undo());

      expect(result.current.drawing.lines[0]).toEqual(none);
      expect(result.current.session.undoCount).toBe(1);
      expect(result.current.notice).toMatchObject({ change: "undone" });
    });

    test("盤面を戻すと、線が消えること", () => {
      act(() => result.current.restart());

      expect(result.current.drawing.lines).toEqual([none, none, none, none]);
      expect(result.current.canRestart).toBe(false);
    });
  });

  describe("待ったを使った盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay([[[0, 5], []], none, none, none], { undoCount: 1 });
    });

    test("リセットすると、同じ問題を0の計数で始めること", () => {
      act(() => result.current.replay());

      expect(result.current.session.undoCount).toBe(0);
      expect(result.current.board).toEqual(board);
    });
  });

  describe("線の先端を選んだ盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay([[[0, 5], []], none, none, none], {
        puzzleState: {
          lines: [[[0, 5], []], none, none, none],
          bastings: [],
          stroke: null,
          selectedCell: 5,
        },
      });
    });

    test("選んだ線を矢印の向きへ延ばすこと", () => {
      act(() => result.current.moveSelection("down"));

      expect(result.current.drawing.lines[0]).toEqual([[0, 5, 10], []]);
      expect(result.current.drawing.selectedCell).toBe(10);
    });

    test("線を残して選びを外すこと", () => {
      act(() => result.current.releaseSelection());

      expect(result.current.drawing.lines[0]).toEqual([[0, 5], []]);
      expect(result.current.drawing.selectedCell).toBeNull();
    });

    test("離れた空いたマスを押すと、届かないマスを知らせること", () => {
      act(() => {
        result.current.beginStroke(20);
        result.current.endStroke();
      });

      expect(result.current.notice).toMatchObject({
        change: "blocked",
        cell: 20,
        reason: "not-adjacent",
      });
    });
  });

  describe("保存した線の形が違う場合", () => {
    test("線の無い盤面から始めること", () => {
      const result = renderPlay([[0, 5], [], [], []] as never);

      expect(result.current.drawing.lines).toEqual([none, none, none, none]);
    });
  });

  describe("最後の1本を残した盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderPlay([
        ...solution.slice(0, -1).map(createConnectedLineConnectLine),
        none,
      ]);
    });

    test("最後の線をつなぐと、評価を添えてクリア演出へ進み、終わると結果へ進むこと", () => {
      act(() => press(result, solution.at(-1)!));
      const clearing = result.current.progress;
      act(() => result.current.completeClearAnimation());

      expect(clearing).toBe("clearing");
      expect(result.current.progress).toBe("result");
      expect(result.current.result?.score.total).toBe(100);
    });
  });
});
