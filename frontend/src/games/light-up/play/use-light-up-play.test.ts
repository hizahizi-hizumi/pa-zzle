import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import {
  _private,
  type LightUpOperation,
  useLightUpPlay,
} from "@/games/light-up/play/use-light-up-play";
import type { LightUpPooledProblem } from "@/games/light-up/problem/problem-pool";
import { selectLightUpProblemForDifficulty } from "@/games/light-up/problem-selection";
import { calculateLightUpSpeedScoreRule } from "@/games/light-up/score";
import {
  createLightUpSession,
  type LightUpSession,
  placeLightUpSessionCell,
  pressLightUpSessionCell,
} from "@/games/light-up/session/session";
import { savePlayState } from "@/games/play-state-persistence";

type HookResult = { current: ReturnType<typeof useLightUpPlay> };

const { createPlayState } = _private;

const difficulty = "1";
const initial = selectLightUpProblemForDifficulty(
  difficulty,
  "use-light-up-play",
);
const startedAt = 1_000;

/** seed で選ばれる L1 の問題（7×7）の答えのカメラ。 */
const solvingCells = [2, 6, 7, 12, 16, 18, 24, 30, 35, 41, 43, 46] as const;
const lastSolvingCell = solvingCells.at(-1) ?? 0;
const unlitWhiteCell = 1;
const blackCell = 4;

/** 答えのカメラを最後の1つだけ残して置いた盤面。 */
const lastBulbSession = solvingCells
  .slice(0, -1)
  .reduce(
    (session, cellIndex, order) =>
      placeLightUpSessionCell(session, cellIndex, "bulb", 2_000 + order),
    createLightUpSession(initial.problem, startedAt),
  );

function renderRestoredPlay(
  pooled: LightUpPooledProblem,
  session: LightUpSession,
  operation: LightUpOperation | null = null,
): HookResult {
  const problemId = createProblemId(pooled.identity);
  savePlayState("light-up", problemId, {
    ...createPlayState(pooled, session.startedAt),
    session,
    operation,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() => useLightUpPlay(difficulty, pooled, problemId)).result;
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("useLightUpPlay", () => {
  describe("問題を渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useLightUpPlay(difficulty, initial, createProblemId(initial.identity)),
      ));
    });

    test("渡した問題の、何も置いていない盤面でプレイを始めること", () => {
      const { size, cells, progress, problemIdentity, operation } =
        result.current;

      expect(size).toBe(7);
      expect(cells.every(({ placement }) => placement === null)).toBe(true);
      expect(progress).toBe("playing");
      expect(problemIdentity).toEqual(initial.identity);
      expect(operation).toBeNull();
    });

    test("白いマスを押すと、カメラを置いて映したことを知らせること", () => {
      act(() => result.current.pressCell(unlitWhiteCell, "primary"));
      const { operation, cells } = result.current;

      expect(operation).toMatchObject({
        type: "bulb-lit",
        cellIndex: unlitWhiteCell,
      });
      expect(cells[unlitWhiteCell]?.lit).toBe(true);
    });

    test("白いマスへ直接置けること", () => {
      act(() => result.current.placeCell(unlitWhiteCell, "mark"));
      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "mark-placed",
        cellIndex: unlitWhiteCell,
      });
    });

    test("黒いマスを押しても盤面を変えず、知らせもしないこと", () => {
      act(() => result.current.pressCell(blackCell, "primary"));
      const { operation, canUndo } = result.current;

      expect(operation).toBeNull();
      expect(canUndo).toBe(false);
    });
  });

  describe("カメラを1つ置いた盤面を開き直した場合", () => {
    const placedSession = pressLightUpSessionCell(
      createLightUpSession(initial.problem, startedAt),
      unlitWhiteCell,
      "primary",
      2_000,
    );
    const placed: LightUpOperation = {
      id: 0,
      type: "bulb-lit",
      cellIndex: unlitWhiteCell,
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initial, placedSession, placed);
    });

    test("同じマスを押すと、カメラを消したことを、開き直す前の知らせと別の id で知らせること", () => {
      act(() => result.current.pressCell(unlitWhiteCell, "primary"));
      const { operation } = result.current;

      expect(operation).toMatchObject({ type: "emptied" });
      expect(operation?.id).not.toBe(placed.id);
    });

    test("待ったで置いたカメラを取り消し、知らせを消すこと", () => {
      act(() => result.current.undo());
      const { cells, session, operation } = result.current;

      expect(cells[unlitWhiteCell]?.placement).toBeNull();
      expect(session.undoCount).toBe(1);
      expect(operation).toBeNull();
    });
  });

  describe("カメラを1つ置いて、印を付ける切り替えをオンにした場合", () => {
    const otherWhiteCell = 0;
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        pressLightUpSessionCell(
          createLightUpSession(initial.problem, startedAt),
          unlitWhiteCell,
          "primary",
          2_000,
        ),
      );
      act(() => result.current.toggleMarkInput());
    });

    test("空白のマスを押すと、印を付けたことを知らせること", () => {
      act(() => result.current.pressCell(otherWhiteCell, "primary"));
      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "mark-placed",
        cellIndex: otherWhiteCell,
      });
    });

    test("もう一度切り替えると、オフに戻すこと", () => {
      act(() => result.current.toggleMarkInput());
      const { inputMode } = result.current;

      expect(inputMode).toBe("bulb");
    });

    test("待ったではオンのままにすること", () => {
      act(() => result.current.undo());
      const { inputMode } = result.current;

      expect(inputMode).toBe("mark");
    });

    test.each(["restart", "replay"] as const)(
      "%s でオフに戻すこと",
      (operation) => {
        act(() => result.current[operation]());
        const { inputMode } = result.current;

        expect(inputMode).toBe("bulb");
      },
    );

    test("開き直しても、オンのまま続けること", () => {
      const { result: reopened } = renderHook(() =>
        useLightUpPlay(difficulty, initial, createProblemId(initial.identity)),
      );
      const { inputMode } = reopened.current;

      expect(inputMode).toBe("mark");
    });
  });

  describe("印を付ける切り替えを持たない保存を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const problemId = createProblemId(initial.identity);
      const { inputMode: _inputMode, ...saved } = createPlayState(
        initial,
        startedAt,
      );
      savePlayState("light-up", problemId, {
        ...saved,
        session: lastBulbSession,
      });
      ({ result } = renderHook(() =>
        useLightUpPlay(difficulty, initial, problemId),
      ));
    });

    test("盤面を捨てずに、オフから続けること", () => {
      const { session, inputMode } = result.current;

      expect(session.puzzleState).toEqual(lastBulbSession.puzzleState);
      expect(inputMode).toBe("bulb");
    });
  });

  describe("ほかのマスへ移った後の盤面を開き直した場合", () => {
    const movedSession = pressLightUpSessionCell(
      pressLightUpSessionCell(
        createLightUpSession(initial.problem, startedAt),
        unlitWhiteCell,
        "primary",
        2_000,
      ),
      0,
      "primary",
      3_000,
    );
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initial, movedSession);
    });

    test("戻ってカメラを外すと、外したカメラを数えること", () => {
      act(() => result.current.pressCell(unlitWhiteCell, "primary"));
      const { removedBulbCount } = result.current;

      expect(removedBulbCount).toBe(1);
    });

    test("盤面を戻すと何も置いていない盤面にすること", () => {
      act(() => result.current.restart());
      const { cells, canRestart } = result.current;

      expect(cells.every(({ placement }) => placement === null)).toBe(true);
      expect(canRestart).toBe(false);
    });
  });

  describe("答えのカメラが残り1つの盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initial, lastBulbSession);
    });

    test("最後のカメラを置くと完成演出へ進み、遊んだ問題の作業の量で結果を作ること", () => {
      act(() => result.current.pressCell(lastSolvingCell, "primary"));
      const { progress, status, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult?.workload).toEqual(initial.workload);
      expect(playResult?.speedRule).toEqual(
        calculateLightUpSpeedScoreRule(initial.workload),
      );
    });
  });

  describe("完成演出の間の盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initial, lastBulbSession);
      act(() => result.current.pressCell(lastSolvingCell, "primary"));
    });

    test("盤面の操作を受け付けないこと", () => {
      act(() => result.current.pressCell(unlitWhiteCell, "primary"));
      const { cells } = result.current;

      expect(cells[unlitWhiteCell]?.placement).toBeNull();
    });

    test("印を付ける切り替えを受け付けないこと", () => {
      act(() => result.current.toggleMarkInput());
      const { inputMode } = result.current;

      expect(inputMode).toBe("bulb");
    });

    test("完成演出を終えると結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());
      const { progress } = result.current;

      expect(progress).toBe("result");
    });

    test("リセットで同じ問題を何も置いていない盤面から始めること", () => {
      act(() => result.current.replay());
      const { progress, problemIdentity, cells } = result.current;

      expect(progress).toBe("playing");
      expect(problemIdentity).toEqual(initial.identity);
      expect(cells.every(({ placement }) => placement === null)).toBe(true);
    });
  });
});
