import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemSeed } from "@/games/problem-seed";
import {
  _private,
  type SkyscrapersOperation,
  useSkyscrapersPlay,
} from "@/games/skyscrapers/play/use-skyscrapers-play";
import { SKYSCRAPERS_GENERATOR_VERSION } from "@/games/skyscrapers/problem/problem";
import type { SkyscrapersPooledProblem } from "@/games/skyscrapers/problem/problem-pool";
import { selectSkyscrapersProblemForDifficulty } from "@/games/skyscrapers/problem-selection";
import {
  isSkyscrapersCityEmpty,
  parseSkyscrapersBoard,
} from "@/games/skyscrapers/puzzle/board";
import {
  inputSkyscrapersSessionHeight,
  type SkyscrapersSession,
  selectSkyscrapersSessionCell,
} from "@/games/skyscrapers/session/session";

vi.mock("@/games/problem-seed", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@/games/problem-seed")>();
  return {
    ...original,
    createProblemSeed: vi.fn(original.createProblemSeed),
  };
});

type HookResult = { current: ReturnType<typeof useSkyscrapersPlay> };

const { createPlayState } = _private;

/**
 * ```text
 *    . . 3 .
 * 1  4 3 2 1  .
 * 2  2 4 1 3  2
 * .  1 2 3 4  .
 * 2  3 1 4 2  .
 *    2 . . .
 * ```
 */
const pooled = {
  problem: { board: parseSkyscrapersBoard("1022002002003000") },
  identity: {
    generatorVersion: SKYSCRAPERS_GENERATOR_VERSION,
    seed: "use-play",
    conditions: {
      size: 4,
      readingWeightLimit: 4,
      crossCheckRounds: 0,
      clueKeepRatio: 0.4,
    },
  },
  workload: {
    buildingCount: 16,
    lightStallCount: 3,
    heavyStallCount: 0,
    crossCheckCount: 0,
  },
} as const satisfies SkyscrapersPooledProblem;
const problemId = createProblemId(pooled.identity);
const initialState = createPlayState(pooled, 1_000);

const solution = [4, 3, 2, 1, 2, 4, 1, 3, 1, 2, 3, 4, 3, 1, 4, 2] as const;
const lastCellIndex = solution.length - 1;
const lastHeight = solution[lastCellIndex]!;

function build(
  session: SkyscrapersSession,
  cellIndex: number,
  height: number,
): SkyscrapersSession {
  return inputSkyscrapersSessionHeight(
    selectSkyscrapersSessionCell(session, cellIndex),
    "building",
    height,
    2_000,
  ).session;
}

/** 答えの最後の1棟だけを残し、そのマスを選んである街。 */
const lastLotSession = selectSkyscrapersSessionCell(
  solution
    .slice(0, -1)
    .reduce(
      (session, height, cellIndex) => build(session, cellIndex, height),
      initialState.session,
    ),
  lastCellIndex,
);

function renderRestoredPlay(
  session: SkyscrapersSession,
  operation: SkyscrapersOperation | null = null,
): HookResult {
  savePlayState("skyscrapers", problemId, {
    ...initialState,
    session,
    operation,
  });
  return renderHook(() => useSkyscrapersPlay("1", pooled, undefined, problemId))
    .result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useSkyscrapersPlay", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => useSkyscrapersPlay("1")));
    });

    test("問題集の問題を、何も建っていない街から始めること", () => {
      const { city, progress, canInputHeight, canUndo } = result.current;

      expect(city.lots.every(({ height }) => height === null)).toBe(true);
      expect(progress).toBe("playing");
      expect(canInputHeight).toBe(false);
      expect(canUndo).toBe(false);
    });

    test("マスを選ぶと高さを押せるようになること", () => {
      act(() => result.current.selectCell(5));
      const { selectedCellIndex, canInputHeight } = result.current;

      expect(selectedCellIndex).toBe(5);
      expect(canInputHeight).toBe(true);
    });

    test("外の数字の所から見始めること", () => {
      const { viewpoint } = result.current.city.clues[0]!;

      act(() => result.current.viewFrom(viewpoint));
      const viewedClues = result.current.city.clues.filter(
        ({ viewed }) => viewed,
      );

      expect(viewedClues.map((clue) => clue.viewpoint)).toEqual([viewpoint]);
    });
  });

  describe("マスを選んだ街を開き直した場合", () => {
    const restoredOperation = {
      id: 3,
      type: "built",
      cellIndex: 0,
      buildingHeight: 4,
    } as const;
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        selectSkyscrapersSessionCell(build(initialState.session, 0, 4), 5),
        restoredOperation,
      );
    });

    test("高さを押すと、建てたことを、開き直す前の知らせと別の id で知らせること", () => {
      act(() => result.current.inputHeight(4));
      const { operation, city } = result.current;

      expect(operation).toMatchObject({
        type: "built",
        cellIndex: 5,
        buildingHeight: 4,
      });
      expect(operation?.id).not.toBe(restoredOperation.id);
      expect(city.lots[5]?.height).toBe(4);
    });

    test("待ったで前のマスのビルを戻し、建て直しに数え、知らせを消すこと", () => {
      act(() => result.current.undo());
      const { city, retractionCount, operation } = result.current;

      expect(city.lots[0]?.height).toBeNull();
      expect(retractionCount).toBe(1);
      expect(operation).toBeNull();
    });

    test("盤面を戻すと何も建っていない街にすること", () => {
      act(() => result.current.restart());
      const { city, canRestart } = result.current;

      expect(city.lots.every(({ height }) => height === null)).toBe(true);
      expect(canRestart).toBe(false);
    });

    test("選んだマスに何も無ければ、消す操作を知らせないこと", () => {
      act(() => result.current.clearLot());
      const { operation } = result.current;

      expect(operation).toEqual(restoredOperation);
    });
  });

  describe("建てたビルのあるマスを選んだ街を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(build(initialState.session, 0, 4));
    });

    test("消す操作でビルを消し、音を鳴らさない操作として知らせること", () => {
      act(() => result.current.clearLot());
      const { operation, city } = result.current;

      expect(operation).toMatchObject({
        type: "demolished",
        cellIndex: 0,
        buildingHeight: 4,
        silent: true,
      });
      expect(city.lots[0]?.height).toBeNull();
    });
  });

  describe("メモに切り替えてビルとメモを置いた、問題集の問題の場合", () => {
    const seeds = { current: "current", next: "next" };
    const [current, next] = [seeds.current, seeds.next].map((seed) =>
      selectSkyscrapersProblemForDifficulty("1", seed),
    );
    let result: HookResult;

    beforeEach(() => {
      vi.mocked(createProblemSeed)
        .mockReturnValueOnce(seeds.current)
        .mockReturnValueOnce(seeds.next);
      ({ result } = renderHook(() => useSkyscrapersPlay("1", current)));
      act(() => {
        result.current.selectCell(0);
        result.current.inputHeight(1);
        result.current.selectCell(1);
        result.current.toggleMemoInput();
        result.current.inputHeight(2);
      });
    });

    test("別の問題を選ぶと、今の問題を避けて選び直し、何も置いていない街から始めること", () => {
      act(() => result.current.startNewProblem());
      const { problemIdentity, status, inputMode, operation, session } =
        result.current;

      expect(problemIdentity).toEqual(next?.identity);
      expect(status).toBe("playing");
      expect(inputMode).toBe("building");
      expect(operation).toBeNull();
      expect(isSkyscrapersCityEmpty(session.puzzleState)).toBe(true);
    });
  });

  describe("メモに切り替えた場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        selectSkyscrapersSessionCell(initialState.session, 5),
      );
      act(() => result.current.toggleMemoInput());
    });

    test("押した高さをメモに書くこと", () => {
      act(() => result.current.inputHeight(4));
      const { operation, city } = result.current;

      expect(operation?.type).toBe("memo-written");
      expect(city.lots[5]?.memo).toEqual([4]);
    });
  });

  describe("最後の1棟が残る街を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastLotSession);
    });

    test("最後の1棟を建てると完成演出へ進み、遊んだ問題の作業の量で結果を作ること", () => {
      act(() => result.current.inputHeight(lastHeight));
      const { progress, status, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult?.workload).toEqual(pooled.workload);
      expect(playResult?.retractionCount).toBe(0);
    });
  });

  describe("完成演出の間の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastLotSession);
      act(() => result.current.inputHeight(lastHeight));
    });

    test("マスを選べないこと", () => {
      act(() => result.current.selectCell(0));
      const { selectedCellIndex } = result.current;

      expect(selectedCellIndex).toBeNull();
    });

    test("完成演出を終えると結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());
      const { progress } = result.current;

      expect(progress).toBe("result");
    });

    test("リセットで同じ問題を何も建っていない街から始めること", () => {
      act(() => result.current.replay());
      const { progress, problemIdentity, city } = result.current;

      expect(progress).toBe("playing");
      expect(problemIdentity).toEqual(pooled.identity);
      expect(city.lots.every(({ height }) => height === null)).toBe(true);
    });
  });
});
