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
  cycleLightUpSessionCell,
  type LightUpSession,
  placeLightUpSessionCell,
} from "@/games/light-up/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemSeed } from "@/games/problem-seed";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

type HookResult = { current: ReturnType<typeof useLightUpPlay> };

const { createPlayState } = _private;

const difficulty = "1";
const initialSeed = "use-light-up-play";
const initial = selectLightUpProblemForDifficulty(difficulty, initialSeed);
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
  return renderHook(() =>
    useLightUpPlay(difficulty, pooled, undefined, problemId),
  ).result;
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.mocked(createProblemSeed).mockReset();
});

describe("useLightUpPlay", () => {
  describe("難易度だけを渡した場合", () => {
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

    test("白いマスを押すと、カメラを置いて映したことを知らせること", () => {
      act(() => result.current.cycleCell(unlitWhiteCell, "forward"));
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
      act(() => result.current.cycleCell(blackCell, "forward"));
      const { operation, canUndo } = result.current;

      expect(operation).toBeNull();
      expect(canUndo).toBe(false);
    });
  });

  describe("カメラを1つ置いた盤面を開き直した場合", () => {
    const placedSession = cycleLightUpSessionCell(
      createLightUpSession(initial.problem, startedAt),
      unlitWhiteCell,
      "forward",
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

    test("同じマスを押すと、印を付けたことを、開き直す前の知らせと別の id で知らせること", () => {
      act(() => result.current.cycleCell(unlitWhiteCell, "forward"));
      const { operation } = result.current;

      expect(operation).toMatchObject({ type: "mark-placed" });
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

  describe("ほかのマスへ移った後の盤面を開き直した場合", () => {
    const movedSession = cycleLightUpSessionCell(
      cycleLightUpSessionCell(
        createLightUpSession(initial.problem, startedAt),
        unlitWhiteCell,
        "forward",
        2_000,
      ),
      0,
      "forward",
      3_000,
    );
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initial, movedSession);
    });

    test("戻ってカメラを外すと、外したカメラを数えること", () => {
      act(() => result.current.cycleCell(unlitWhiteCell, "forward"));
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
      act(() => result.current.cycleCell(lastSolvingCell, "forward"));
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
      act(() => result.current.cycleCell(lastSolvingCell, "forward"));
    });

    test("盤面の操作を受け付けないこと", () => {
      act(() => result.current.cycleCell(unlitWhiteCell, "forward"));
      const { cells } = result.current;

      expect(cells[unlitWhiteCell]?.placement).toBeNull();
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
