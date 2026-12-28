import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import {
  _private,
  type LightsOffOperation,
  useLightsOffPlay,
} from "@/games/lights-off/play/use-lights-off-play";
import type { LightsOffPooledProblem } from "@/games/lights-off/problem/problem-pool";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import { parseLightsOffGrid } from "@/games/lights-off/puzzle/grid-notation";
import {
  createLightsOffSession,
  type LightsOffSession,
  pressLightsOffSessionCell,
} from "@/games/lights-off/session/session";
import { savePlayState } from "@/games/play-state-persistence";

const { board, flags: initialLights } = parseLightsOffGrid([
  "##-",
  "#.#",
  "-##",
]);
const holeCellIndex = 4;
const pooledProblem: LightsOffPooledProblem = {
  problem: { board, initialLights },
  identity: {
    generatorVersion: "1",
    seed: "use-lights-off-play",
    conditions: { size: 5, holeCount: 1, pressCount: 2 },
  },
  minimumPressCount: 2,
  workload: { stepCount: 1, heaviestStepCost: 2, totalCost: 2 },
};
const problemId = createProblemId(pooledProblem.identity);
const initialSession = createLightsOffSession(pooledProblem.problem, 1_000);
const markedSession = pressLightsOffSessionCell(initialSession, 0, 2_000);
const clearedSession = pressLightsOffSessionCell(markedSession, 8, 3_000);

const { createPlayState } = _private;

type HookResult = { current: ReturnType<typeof useLightsOffPlay> };

function renderRestoredPlay(
  session: LightsOffSession,
  operation: LightsOffOperation | null = null,
): HookResult {
  savePlayState("lights-off", problemId, {
    ...createPlayState(pooledProblem, session.startedAt),
    session,
    operation,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() => useLightsOffPlay("1", pooledProblem, problemId))
    .result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useLightsOffPlay", () => {
  describe("始めたばかりの盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useLightsOffPlay("1", pooledProblem, problemId),
      ));
    });

    test("始めの明かりと最少の数を渡し、盤面を戻せないこと", () => {
      const { lights, markedCellCount, minimumPressCount, canRestart } =
        result.current;

      expect(lights).toEqual(initialLights);
      expect(markedCellCount).toBe(0);
      expect(minimumPressCount).toBe(2);
      expect(canRestart).toBe(false);
    });

    test("マスを押すと、印の付いたことを知らせ、押したマスを数えること", () => {
      act(() => result.current.pressCell(0));
      const { presses, markedCellCount, operation, canRestart } =
        result.current;

      expect(listFlaggedLightsOffCells(presses)).toEqual([0]);
      expect(markedCellCount).toBe(1);
      expect(operation).toMatchObject({ cellIndex: 0, marked: true });
      expect(canRestart).toBe(true);
    });

    test("続けて2回押すと、2回とも受けて押す前に戻すこと", () => {
      act(() => {
        result.current.pressCell(0);
        result.current.pressCell(0);
      });
      const { lights, markedCellCount, operation, session } = result.current;

      expect(lights).toEqual(initialLights);
      expect(markedCellCount).toBe(0);
      expect(operation).toMatchObject({ cellIndex: 0, marked: false });
      expect(session.pressCount).toBe(2);
    });

    test("穴を押しても、何も知らせないこと", () => {
      act(() => result.current.pressCell(holeCellIndex));
      const { operation, session } = result.current;

      expect(operation).toBeNull();
      expect(session.pressCount).toBe(0);
    });
  });

  describe("印が1つ付いた盤面の場合", () => {
    const lastOperation: LightsOffOperation = {
      id: 0,
      cellIndex: 0,
      marked: true,
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(markedSession, lastOperation);
    });

    test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      act(() => result.current.pressCell(1));
      const { operation } = result.current;

      expect(operation?.cellIndex).toBe(1);
      expect(operation?.id).not.toBe(lastOperation.id);
    });

    test("盤面を戻すと、始めの盤に戻して操作の知らせを消すこと", () => {
      act(() => result.current.restart());
      const { lights, markedCellCount, operation, session } = result.current;

      expect(lights).toEqual(initialLights);
      expect(markedCellCount).toBe(0);
      expect(operation).toBeNull();
      expect(session.restartCount).toBe(1);
    });

    test("最後の明かりを消すと、完成演出へ進み、問題の最少の数で結果を作ること", () => {
      act(() => result.current.pressCell(8));
      const {
        status,
        progress,
        operation,
        result: playResult,
      } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(operation).toMatchObject({ cellIndex: 8 });
      expect(playResult).toMatchObject({
        markedCellCount: 2,
        workload: { minimumPressCount: 2, imaginedPressCount: 2 },
        extraMarkCount: 0,
      });
    });
  });

  describe("クリアした盤面を読み戻した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(clearedSession);
    });

    test("押しても盤面を変えないこと", () => {
      act(() => result.current.pressCell(1));
      const { session } = result.current;

      expect(session.pressCount).toBe(2);
    });

    test("同じ問題を新しいプレイとして始め直せること", () => {
      act(() => result.current.replay());
      const { lights, progress, session } = result.current;

      expect(lights).toEqual(initialLights);
      expect(progress).toBe("playing");
      expect(session.pressCount).toBe(0);
    });
  });
});
