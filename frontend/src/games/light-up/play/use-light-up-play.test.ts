import { act, cleanup, renderHook } from "@testing-library/react";

import { useLightUpPlay } from "@/games/light-up/play/use-light-up-play";
import { selectLightUpProblemForDifficulty } from "@/games/light-up/problem-selection";
import { calculateLightUpSpeedScoreRule } from "@/games/light-up/score";
import { createProblemSeed } from "@/games/problem-seed";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

type HookResult = { current: ReturnType<typeof useLightUpPlay> };

const difficulty = "1";
const initialSeed = "use-light-up-play";
const initial = selectLightUpProblemForDifficulty(difficulty, initialSeed);

/** seed で選ばれる L1 の問題（7×7）の答えの電球。 */
const solvingCells = [2, 6, 7, 12, 16, 18, 24, 30, 35, 41, 43, 46] as const;
const unlitWhiteCell = 1;
const blackCell = 4;

function pressAll(result: HookResult, cellIndices: readonly number[]): void {
  for (const cellIndex of cellIndices) {
    act(() => result.current.cycleCell(cellIndex, "forward"));
  }
}

afterEach(() => {
  cleanup();
  vi.mocked(createProblemSeed).mockReset();
});

describe("useLightUpPlay", () => {
  let result: HookResult;

  beforeEach(() => {
    vi.mocked(createProblemSeed).mockReturnValueOnce(initialSeed);
    ({ result } = renderHook(() => useLightUpPlay(difficulty)));
  });

  test("seed で問題集から選んだ問題の、何も置いていない盤面でプレイを始めること", () => {
    const { size, cells, progress, problemIdentity, operation } =
      result.current;

    expect(size).toBe(7);
    expect(cells.every(({ placement }) => placement === null)).toBe(true);
    expect(progress).toBe("playing");
    expect(problemIdentity).toEqual(initial.identity);
    expect(operation).toBeNull();
  });

  const operationCases = [
    ["1回押すと電球を置いた", 1, "bulb-lit"],
    ["2回押すと印を付けた", 2, "mark-placed"],
    ["3回押すと空白に戻した", 3, "emptied"],
  ] as const;

  test.each(operationCases)(
    "%s ことを知らせること",
    (_, pressCount, expected) => {
      pressAll(result, Array(pressCount).fill(unlitWhiteCell));

      expect(result.current.operation).toMatchObject({
        type: expected,
        cellIndex: unlitWhiteCell,
      });
    },
  );

  test("黒いマスを押しても盤面を変えず、知らせもしないこと", () => {
    act(() => result.current.cycleCell(blackCell, "forward"));

    expect(result.current.operation).toBeNull();
    expect(result.current.canUndo).toBe(false);
  });

  test("電球を置くと照らされたマスを返すこと", () => {
    pressAll(result, [unlitWhiteCell]);

    expect(result.current.cells[unlitWhiteCell]?.lit).toBe(true);
    expect(result.current.cells[unlitWhiteCell + 1]?.lit).toBe(true);
  });

  test("ほかのマスを押してから戻って電球を外すと、外した電球を数えること", () => {
    pressAll(result, [unlitWhiteCell, 0, unlitWhiteCell]);

    expect(result.current.removedBulbCount).toBe(1);
  });

  describe("電球を1つ置いた後の場合", () => {
    beforeEach(() => {
      pressAll(result, [unlitWhiteCell]);
    });

    test("Delete などで直接空白にできること", () => {
      act(() => result.current.placeCell(unlitWhiteCell, null));

      expect(result.current.cells[unlitWhiteCell]?.placement).toBeNull();
    });

    test("待ったで1つ前の盤面へ戻し、知らせを消すこと", () => {
      act(() => result.current.undo());

      expect(result.current.cells[unlitWhiteCell]?.placement).toBeNull();
      expect(result.current.session.undoCount).toBe(1);
      expect(result.current.operation).toBeNull();
    });
  });

  describe("電球を2つ置いた後の場合", () => {
    beforeEach(() => {
      pressAll(result, [unlitWhiteCell, 0]);
    });

    test("盤面を戻すと何も置いていない盤面にすること", () => {
      act(() => result.current.restart());

      expect(
        result.current.cells.every(({ placement }) => placement === null),
      ).toBe(true);
      expect(result.current.canRestart).toBe(false);
    });
  });

  describe("答えのとおりに電球を置いた場合", () => {
    beforeEach(() => {
      pressAll(result, solvingCells);
    });

    test("クリアして完成演出に入り、結果を作ること", () => {
      const { progress, status, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult?.workload).toEqual(initial.workload);
      expect(playResult?.speedRule).toEqual(
        calculateLightUpSpeedScoreRule(initial.workload),
      );
    });

    test("完成演出を終えると結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());

      expect(result.current.progress).toBe("result");
    });

    test("完成演出の間は盤面の操作を受け付けないこと", () => {
      act(() => result.current.cycleCell(unlitWhiteCell, "forward"));

      expect(result.current.cells[unlitWhiteCell]?.placement).toBeNull();
    });

    test("リセットで同じ問題を新しいプレイとして始めること", () => {
      act(() => result.current.replay());

      expect(result.current.progress).toBe("playing");
      expect(result.current.problemIdentity).toEqual(initial.identity);
      expect(
        result.current.cells.every(({ placement }) => placement === null),
      ).toBe(true);
    });
  });
});
