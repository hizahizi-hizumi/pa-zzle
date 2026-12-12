import { act, cleanup, renderHook } from "@testing-library/react";

import type { BridgesDifficulty } from "@/games/bridges/difficulty";
import {
  _private,
  type BridgesEdgeNotice,
  useBridgesPlay,
} from "@/games/bridges/play/use-bridges-play";
import type { BridgesPooledProblem } from "@/games/bridges/problem/problem-pool";
import { measureBridgesSolveWorkload } from "@/games/bridges/problem/workload";
import { selectBridgesProblemForDifficulty } from "@/games/bridges/problem-selection";
import {
  getBridgesNetwork,
  parseBridgesBoard,
} from "@/games/bridges/puzzle/board";
import {
  type BridgesSession,
  createBridgesSession,
  cycleBridgesSessionEdge,
} from "@/games/bridges/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId, type ProblemId } from "@/games/problem-id";
import { createProblemSeed } from "@/games/problem-seed";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

type HookResult = { current: ReturnType<typeof useBridgesPlay> };

const { createPlayState } = _private;

const difficulty: BridgesDifficulty = "2";
const initialSeed = "use-bridges-play-a";
const otherSeed = "use-bridges-play-b";
const initial = selectBridgesProblemForDifficulty(difficulty, initialSeed);
const other = selectBridgesProblemForDifficulty(difficulty, otherSeed);
const solution = [1, 2, 1, 2, 2, 1, 2, 2, 1, 0, 2, 0, 1, 1, 1, 2, 0, 1, 1];
const solutionSteps = solution.flatMap((count, edge) =>
  Array.from({ length: count }, () => edge),
);
const firstEdge = solutionSteps[0]!;

function placeBridges(
  problem: BridgesPooledProblem["problem"],
  edges: readonly number[],
  startedAt: number,
): BridgesSession {
  return edges.reduce(
    (session, edge) =>
      cycleBridgesSessionEdge(session, edge, startedAt).session,
    createBridgesSession(problem, startedAt),
  );
}

function storePlayState(
  pooled: BridgesPooledProblem,
  session: BridgesSession,
  edgeNotice: BridgesEdgeNotice | null = null,
): ProblemId {
  const problemId = createProblemId(pooled.identity);
  savePlayState("bridges", problemId, {
    ...createPlayState(pooled, session.startedAt),
    session,
    edgeNotice,
  } satisfies ReturnType<typeof createPlayState>);
  return problemId;
}
function renderRestoredPlay(
  pooled: BridgesPooledProblem,
  session: BridgesSession,
  hookDifficulty: BridgesDifficulty = difficulty,
  edgeNotice: BridgesEdgeNotice | null = null,
): HookResult {
  const problemId = storePlayState(pooled, session, edgeNotice);
  return renderHook(() =>
    useBridgesPlay(hookDifficulty, pooled, undefined, problemId),
  ).result;
}

afterEach(() => {
  cleanup();
  vi.mocked(createProblemSeed).mockReset();
});

describe("useBridgesPlay", () => {
  describe("seed で問題を選んで始めた場合", () => {
    let result: HookResult;

    beforeEach(() => {
      vi.mocked(createProblemSeed).mockReturnValueOnce(initialSeed);
      ({ result } = renderHook(() => useBridgesPlay(difficulty)));
    });

    test("seed で選んだ問題を、橋の無い盤面で始めること", () => {
      const { problemIdentity, bridges, progress } = result.current;

      expect({ problemIdentity, bridges, progress }).toEqual({
        problemIdentity: initial.identity,
        bridges: solution.map(() => 0),
        progress: "playing",
      });
    });
  });

  describe("橋の無い盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => useBridgesPlay(difficulty, initial)));
    });

    test("橋を1本架けると、架けた辺と本数を橋の変化として返すこと", () => {
      act(() => result.current.cycleEdge(firstEdge));
      const { edgeNotice } = result.current;

      expect(edgeNotice).toMatchObject({
        change: "changed",
        edge: firstEdge,
        count: 1,
      });
    });

    test("橋を1本架けると、待ったと盤面を戻すが使えること", () => {
      act(() => result.current.cycleEdge(firstEdge));
      const { canUndo, canRestart } = result.current;

      expect({ canUndo, canRestart }).toEqual({
        canUndo: true,
        canRestart: true,
      });
    });
  });

  describe("橋を1本架けた盤面の場合", () => {
    const placedNotice: BridgesEdgeNotice = {
      id: 0,
      change: "changed",
      edge: firstEdge,
      count: 1,
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        placeBridges(initial.problem, [firstEdge], Date.now()),
        difficulty,
        placedNotice,
      );
    });

    test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      act(() => result.current.undo());
      const { edgeNotice } = result.current;

      expect(edgeNotice).toMatchObject({ change: "undone" });
      expect(edgeNotice?.id).not.toBe(placedNotice.id);
    });

    test("待ったで橋を外し、待ったの回数を数えて、戻したことを橋の変化として返すこと", () => {
      act(() => result.current.undo());
      const { bridges, undoCount, edgeNotice } = result.current;

      expect({ placed: bridges[firstEdge], undoCount, edgeNotice }).toEqual({
        placed: 0,
        undoCount: 1,
        edgeNotice: { id: expect.any(Number), change: "undone" },
      });
    });

    test("盤面を戻すで橋を全部外し、待ったも使えなくなること", () => {
      act(() => result.current.restart());
      const { bridges, canUndo, canRestart } = result.current;

      expect({
        empty: bridges.every((count) => count === 0),
        canUndo,
        canRestart,
      }).toEqual({ empty: true, canUndo: false, canRestart: false });
    });
  });

  describe("交わる橋の片方を架けた盤面の場合", () => {
    const crossing = selectBridgesProblemForDifficulty(
      "5",
      "use-bridges-play-crossing",
    );
    const network = getBridgesNetwork(crossing.problem);
    const crossingEdge = network.crossingEdges.findIndex(
      (crossings) => crossings.length > 0,
    );
    const crossedEdge = network.crossingEdges[crossingEdge]![0]!;
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        crossing,
        placeBridges(crossing.problem, [crossingEdge], Date.now()),
        "5",
      );
    });

    test("もう片方を架けようとすると架けずに、阻んだ橋の辺を橋の変化として返すこと", () => {
      act(() => result.current.cycleEdge(crossedEdge));
      const { edgeNotice, bridges } = result.current;

      expect({ edgeNotice, placed: bridges[crossedEdge] }).toMatchObject({
        edgeNotice: {
          change: "blocked",
          edge: crossedEdge,
          crossingEdges: [crossingEdge],
        },
        placed: 0,
      });
    });
  });

  describe("全部の島がちょうどのまま、2組に分かれた盤面の場合", () => {
    // 島: 0 (0,0)、1 (0,5)、2 (5,0)、3 (5,5)。辺: 0 = 島0-島1、1 = 島0-島2、2 = 島1-島3、3 = 島2-島3。
    // 上の2島と下の2島を1本ずつでつなぐと、どの島もちょうどのまま2組に分かれる。
    const corners: BridgesPooledProblem = {
      ...initial,
      problem: parseBridgesBoard([
        "1....1",
        "......",
        "......",
        "......",
        "......",
        "1....1",
      ]),
    };
    const topEdge = 0;
    const bottomEdge = 3;
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        corners,
        placeBridges(corners.problem, [topEdge, bottomEdge], Date.now()),
        "5",
      );
    });

    test("クリアにせず、分かれた組の数を返すこと", () => {
      const { status, separatedGroupCount } = result.current;

      expect({ status, separatedGroupCount }).toEqual({
        status: "playing",
        separatedGroupCount: 2,
      });
    });
  });

  describe("最後の1本を残して解の橋を架けた盤面の場合", () => {
    const lastEdge = solutionSteps.at(-1)!;
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        placeBridges(initial.problem, solutionSteps.slice(0, -1), Date.now()),
      );
    });

    test("最後の1本を架けるとクリアして完成演出の段へ進み、遊んだ問題の作業の量で評価を返すこと", () => {
      act(() => result.current.cycleEdge(lastEdge));
      const { status, progress, result: playResult } = result.current;

      expect({
        status,
        progress,
        inputCount: playResult?.inputCount,
        workload: playResult?.workload,
      }).toEqual({
        status: "cleared",
        progress: "clearing",
        inputCount: solutionSteps.length,
        workload: measureBridgesSolveWorkload(initial),
      });
    });
  });

  describe("解き終えた盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        placeBridges(initial.problem, solutionSteps, Date.now()),
      );
    });

    test("リセットで同じ問題を橋の無い盤面から始め直すこと", () => {
      act(() => result.current.replay());
      const { problemIdentity, status, bridges } = result.current;

      expect({
        problemId: createProblemId(problemIdentity),
        status,
        empty: bridges.every((count) => count === 0),
      }).toEqual({
        problemId: createProblemId(initial.identity),
        status: "playing",
        empty: true,
      });
    });
  });

  describe("seed で選んだ問題に橋を架けた盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      vi.mocked(createProblemSeed)
        .mockReturnValueOnce(initialSeed)
        .mockReturnValue(otherSeed);
      const problemId = storePlayState(
        initial,
        placeBridges(initial.problem, [firstEdge], Date.now()),
      );
      ({ result } = renderHook(() =>
        useBridgesPlay(difficulty, undefined, undefined, problemId),
      ));
    });

    test("別の問題を始めると、今の問題を避けて選んだ問題を、橋の無い盤面で始めること", () => {
      act(() => result.current.startNewProblem());
      const { problemIdentity, bridges, status } = result.current;

      expect({
        problemIdentity,
        empty: bridges.every((count) => count === 0),
        status,
      }).toEqual({
        problemIdentity: other.identity,
        empty: true,
        status: "playing",
      });
    });
  });
});
