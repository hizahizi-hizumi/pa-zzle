import { act, cleanup, renderHook } from "@testing-library/react";

import { useNurikabePlay } from "@/games/nurikabe/play/use-nurikabe-play";
import {
  encodeNurikabePoolEntry,
  toNurikabePooledProblem,
} from "@/games/nurikabe/problem/problem-pool";
import { selectNurikabeProblemForDifficulty } from "@/games/nurikabe/problem-selection";
import { parseNurikabeClueRows } from "@/games/nurikabe/puzzle/board";
import { calculateNurikabeSpeedScoreRule } from "@/games/nurikabe/score";
import { NURIKABE_CONSECUTIVE_PRESS_MS } from "@/games/nurikabe/session/session";
import { createProblemSeed } from "@/games/problem-seed";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

type HookResult = { current: ReturnType<typeof useNurikabePlay> };

const difficulty = "1";
/** 答えの分かる7×7の問題。 */
const pooled = toNurikabePooledProblem(
  encodeNurikabePoolEntry(
    parseNurikabeClueRows([
      ".......",
      "...5.2.",
      ".......",
      ".1.....",
      "....1..",
      "1..2.3.",
      ".......",
    ]),
    { roundCount: 10, hardRoundCount: 0 },
  ),
);

/** その答え。 */
const answerRows = [
  "#######",
  "#++5#2#",
  "###+#+#",
  "#1#+###",
  "####1#+",
  "1#+2#3+",
  "#######",
];
const answerSeaCells = answerRows
  .join("")
  .split("")
  .flatMap((notation, cellIndex) => (notation === "#" ? [cellIndex] : []));
const clueCellIndex = pooled.problem.clues.findIndex((clue) => clue !== null);

function tap(result: HookResult, cellIndex: number): void {
  act(() => result.current.startStroke(cellIndex, "forward"));
  act(() => result.current.endStroke());
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.mocked(createProblemSeed).mockReset();
});

describe("useNurikabePlay", () => {
  let result: HookResult;

  beforeEach(() => {
    ({ result } = renderHook(() => useNurikabePlay(difficulty, pooled)));
  });

  test("渡した問題の数字だけがある盤面でプレイを始めること", () => {
    const { width, height, cells, progress, problemIdentity } = result.current;

    expect([width, height]).toEqual([7, 7]);
    expect(cells.map(({ clue }) => clue)).toEqual(pooled.problem.clues);
    expect(
      cells.every(({ cell, clue }) =>
        clue === null ? cell === "blank" : true,
      ),
    ).toBe(true);
    expect(progress).toBe("playing");
    expect(problemIdentity).toEqual(pooled.identity);
  });

  test("空白を押すと海に塗り、塗ったマスを知らせること", () => {
    tap(result, 0);

    expect(result.current.cells[0]?.cell).toBe("sea");
    expect(result.current.operation).toMatchObject({
      type: "painted",
      cellIndex: 0,
      cell: "sea",
      paintedCellCount: 1,
    });
  });

  test("押してなぞったマスを、押したマスと同じ状態に塗ること", () => {
    act(() => result.current.startStroke(0, "forward"));
    act(() => result.current.extendStroke([1, 2]));
    act(() => result.current.endStroke());

    expect(result.current.cells.slice(0, 3).map(({ cell }) => cell)).toEqual([
      "sea",
      "sea",
      "sea",
    ]);
    expect(result.current.operation).toMatchObject({
      type: "painted",
      cellIndex: 2,
      paintedCellCount: 2,
    });
  });

  test("数字のマスを押すと、盤面を変えずに通らない操作として知らせること", () => {
    tap(result, clueCellIndex);

    expect(result.current.operation).toMatchObject({
      type: "rejected",
      cellIndex: clueCellIndex,
    });
    expect(result.current.canUndo).toBe(false);
  });

  test("待ったでなぞりを取り消し、海を消したマスを数えること", () => {
    tap(result, 0);
    act(() => result.current.undo());

    expect(result.current.cells[0]?.cell).toBe("blank");
    expect(result.current.seaErasureCount).toBe(1);
    expect(result.current.operation).toBeNull();
  });

  test("盤面を戻すと、数字だけの盤面に戻すこと", () => {
    tap(result, 0);
    act(() => result.current.restart());

    expect(result.current.cells[0]?.cell).toBe("blank");
    expect(result.current.canRestart).toBe(false);
  });

  describe("空白を押して海にし、2×2の海を作った場合", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      act(() => result.current.startStroke(0, "forward"));
      act(() => result.current.extendStroke([1, 7]));
      act(() => result.current.endStroke());
      vi.advanceTimersByTime(1_000);
      tap(result, 8);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    test("続けて押す間合いの間は、その海による知らせを出さないこと", () => {
      const violating = result.current.cells.some(({ violating }) => violating);

      expect(violating).toBe(false);
    });

    test("間合いが明けたら、2×2の海を知らせること", () => {
      act(() => vi.advanceTimersByTime(NURIKABE_CONSECUTIVE_PRESS_MS));

      const violatingCells = result.current.cells.flatMap(
        ({ violating }, cellIndex) => (violating ? [cellIndex] : []),
      );

      expect(violatingCells).toEqual([0, 1, 7, 8]);
    });
  });

  describe("答えの海を塗り終えた場合", () => {
    beforeEach(() => {
      for (const cellIndex of answerSeaCells) {
        tap(result, cellIndex);
      }
    });

    test("クリア演出へ進み、基準時間と点を結果に含めること", () => {
      const { progress, result: playResult } = result.current;

      expect(progress).toBe("clearing");
      expect(playResult?.seaErasureCount).toBe(0);
      expect(playResult?.strokeCount).toBe(answerSeaCells.length);
      expect(playResult?.speedRule).toEqual(
        calculateNurikabeSpeedScoreRule(pooled.workload),
      );
    });

    test("クリア演出を終えると結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());

      expect(result.current.progress).toBe("result");
    });

    test("リセットで同じ問題を新しいプレイとして始めること", () => {
      act(() => result.current.replay());

      expect(result.current.progress).toBe("playing");
      expect(result.current.cells.every(({ violating }) => !violating)).toBe(
        true,
      );
      expect(result.current.problemIdentity).toEqual(pooled.identity);
      expect(result.current.canRestart).toBe(false);
    });
  });
});

describe("useNurikabePlay に問題を渡さない場合", () => {
  const expected = selectNurikabeProblemForDifficulty("4", "seed-b");

  beforeEach(() => {
    vi.mocked(createProblemSeed).mockReturnValueOnce("seed-b");
  });

  test("seed で問題集からその難易度の問題を選ぶこと", () => {
    const { result } = renderHook(() => useNurikabePlay("4"));

    expect(result.current.problemIdentity).toEqual(expected.identity);
  });
});
