import { act, cleanup, renderHook } from "@testing-library/react";

import {
  _private,
  type IceFloorMazeBlockedInput,
  type IceFloorMazeLastSlide,
  useIceFloorMazePlay,
} from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import type { IceFloorMazePooledProblem } from "@/games/ice-floor-maze/problem/problem-pool";
import { parseIceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import type { IceFloorMazeDirection } from "@/games/ice-floor-maze/puzzle/rules";
import {
  createIceFloorMazeSession,
  type IceFloorMazeSession,
  restartIceFloorMazeSession,
  slideIceFloorMazeSessionPiece,
  undoIceFloorMazeSession,
} from "@/games/ice-floor-maze/session/session";
import type { GameProgress } from "@/games/play";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import * as problemSeed from "@/games/problem-seed";

// #  1  #  3  4
// 5  6  7  #  #
// 10 11 #  #  #
// 15 16 S  G  19
// #  21 22 23 #
// 開始位置 17 から下・右・上の3手でゴール 18 に止まる。上は岩ですぐ止まる。
// 右はゴールを通り過ぎて 19 で止まり、19 から行ける 15・5・7 のどこからもゴールで止まれない（詰み）。
// 詰みの中では 19 →左 15 →上 5 →右 7 →左 5 →下 15 →右 19 と滑れ、7 から下と 19 から上は1マスも動けない。
vi.mock("@/games/ice-floor-maze/problem-selection", async () => {
  const { parseIceFloorMazeBoard } = await import(
    "@/games/ice-floor-maze/puzzle/board"
  );
  return {
    selectIceFloorMazeProblemForDifficulty: (
      _difficulty: string,
      seed: string,
    ) => ({
      problem: {
        board: parseIceFloorMazeBoard([
          "#.#..",
          "...##",
          "..###",
          ".....",
          "#...#",
        ]),
        start: 17,
        goal: 18,
      },
      identity: {
        generatorVersion: "3",
        seed,
        conditions: { width: 5, height: 5 },
      },
      optimalMoveCount: 3,
    }),
  };
});

/** 問題の選択に差し替えた問題と同じ盤面を、決まった identity で渡す問題。 */
const mazeProblem: IceFloorMazePooledProblem = {
  problem: {
    board: parseIceFloorMazeBoard([
      "#.#..",
      "...##",
      "..###",
      ".....",
      "#...#",
    ]),
    start: 17,
    goal: 18,
  },
  identity: {
    generatorVersion: "3",
    seed: "ice-floor-maze-main",
    conditions: { width: 5, height: 5 },
  },
  optimalMoveCount: 3,
};
const { deadlockNoticeSlideCount, returnInPlay, replayInPlay } = _private;

type HookResult = ReturnType<typeof useIceFloorMazePlay>;

type DeadlockAndInputOverrides = {
  deadlockedSlideCount?: number | null;
  trapNoticed?: boolean;
  lastSlide?: IceFloorMazeLastSlide | null;
  blockedInput?: IceFloorMazeBlockedInput | null;
};

function slideFrom(
  session: IceFloorMazeSession,
  directions: readonly IceFloorMazeDirection[],
): IceFloorMazeSession {
  return directions.reduce(
    (current, direction) =>
      slideIceFloorMazeSessionPiece(current, direction, current.startedAt)
        .session,
    session,
  );
}

function slideFromStart(
  pooled: IceFloorMazePooledProblem,
  directions: readonly IceFloorMazeDirection[],
): IceFloorMazeSession {
  return slideFrom(
    createIceFloorMazeSession(pooled.problem, Date.now()),
    directions,
  );
}

function createPlayState(
  pooled: IceFloorMazePooledProblem,
  session: IceFloorMazeSession,
  extras: DeadlockAndInputOverrides = {},
) {
  const progress: GameProgress = "playing";
  return {
    session,
    problemIdentity: pooled.identity,
    optimalMoveCount: pooled.optimalMoveCount,
    progress,
    deadlockedSlideCount: null,
    trapNoticed: false,
    lastSlide: null,
    blockedInput: null,
    ...extras,
  };
}
function renderRestoredPlay(
  pooled: IceFloorMazePooledProblem,
  session: IceFloorMazeSession,
  extras: DeadlockAndInputOverrides = {},
): { current: HookResult } {
  const problemId = createProblemId(pooled.identity);
  savePlayState(
    "ice-floor-maze",
    problemId,
    createPlayState(pooled, session, extras),
  );
  return renderHook(() =>
    useIceFloorMazePlay("1", pooled, undefined, problemId),
  ).result;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useIceFloorMazePlay", () => {
  describe("駒が開始位置にいる場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      ({ result } = renderHook(() => useIceFloorMazePlay("1")));
    });

    test("駒を開始位置に置き、盤面・ゴール・最短手数を持って始めること", () => {
      const {
        board,
        goal,
        position,
        optimalMoveCount,
        lastSlide,
        blockedInput,
      } = result.current;

      expect({ width: board.width, height: board.height }).toEqual({
        width: 5,
        height: 5,
      });
      expect(goal).toBe(18);
      expect(position).toBe(17);
      expect(optimalMoveCount).toBe(3);
      expect(lastSlide).toBeNull();
      expect(blockedInput).toBeNull();
    });

    test("滑らせると駒を止まった位置へ動かし、通ったマスを直前の滑りとして渡すこと", () => {
      act(() => result.current.slide("down"));
      const { position, moveCount, lastSlide } = result.current;

      expect(position).toBe(22);
      expect(moveCount).toBe(1);
      expect(lastSlide).toMatchObject({
        direction: "down",
        from: 17,
        to: 22,
        path: [22],
        passedGoal: false,
        isClearingMove: false,
        entersTrap: false,
      });
    });

    test("ゴールに止まれる所へ滑っても、もうゴールに止まれないことを知らせないこと", () => {
      act(() => result.current.slide("down"));
      const { isTrapped } = result.current;

      expect(isTrapped).toBe(false);
    });

    test("ゴールを通り過ぎた滑りを直前の滑りで知らせること", () => {
      act(() => result.current.slide("right"));
      const { lastSlide, status } = result.current;

      expect(lastSlide).toMatchObject({
        to: 19,
        path: [18, 19],
        passedGoal: true,
      });
      expect(status).toBe("playing");
    });

    test("詰みに入った滑りでは知らせないこと", () => {
      act(() => result.current.slide("right"));
      const { isTrapped, lastSlide } = result.current;

      expect(isTrapped).toBe(false);
      expect(lastSlide).toMatchObject({ to: 19, entersTrap: false });
    });

    test("1マスも動けない向きでは駒も手数も変えず、成立しなかった向きを渡すこと", () => {
      act(() => result.current.slide("up"));
      const { position, moveCount, blockedInput, lastSlide } = result.current;

      expect(position).toBe(17);
      expect(moveCount).toBe(0);
      expect(blockedInput).toMatchObject({
        direction: "up",
        from: 17,
        stopper: 12,
      });
      expect(lastSlide).toBeNull();
    });

    test("同じ描画の間に続けて入力した滑りを入力の順にすべて適用すること", () => {
      act(() => {
        for (const direction of ["down", "right", "up"] as const) {
          result.current.slide(direction);
        }
      });
      const { position, moveCount, status } = result.current;

      expect(position).toBe(18);
      expect(moveCount).toBe(3);
      expect(status).toBe("cleared");
    });

    describe("1マスも動けない向きを選んだ場合", () => {
      let firstId: number | undefined;

      beforeEach(() => {
        act(() => result.current.slide("up"));
        firstId = result.current.blockedInput?.id;
      });

      test("同じ向きをもう一度選ぶと、前と別の id で成立しなかった向きを渡すこと", () => {
        act(() => result.current.slide("up"));
        const { blockedInput } = result.current;

        expect(blockedInput?.id).not.toBe(firstId);
      });
    });
  });

  describe("下へ滑った盤面の場合", () => {
    const lastSlide: IceFloorMazeLastSlide = {
      id: 0,
      direction: "down",
      from: 17,
      to: 22,
      path: [22],
      crumbledRock: null,
      crackedIce: [],
      pushedSnow: null,
      movedBlock: null,
      stoppedOnFloor: false,
      passedGoal: false,
      isClearingMove: false,
      entersTrap: false,
    };
    let result: { current: HookResult };
    let restoredLastSlide: IceFloorMazeLastSlide | null;

    beforeEach(() => {
      result = renderRestoredPlay(
        mazeProblem,
        slideFromStart(mazeProblem, ["down"]),
        { lastSlide },
      );
      restoredLastSlide = result.current.lastSlide;
    });

    test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      act(() => result.current.slide("right"));
      const { lastSlide: next } = result.current;

      expect(next).toMatchObject({ from: 22, to: 23 });
      expect(next?.id).not.toBe(lastSlide.id);
    });

    test("成立しない向きを選ぶと、直前の滑りを跡の元として同じまま残し、成立しなかった向きを別に渡すこと", () => {
      act(() => result.current.slide("down"));
      const { lastSlide: kept, blockedInput, moveCount } = result.current;

      expect(kept).toBe(restoredLastSlide);
      expect(blockedInput).toMatchObject({
        direction: "down",
        from: 22,
        stopper: null,
      });
      expect(moveCount).toBe(1);
    });
  });

  describe("下へ滑った後に成立しない向きを選んだ盤面の場合", () => {
    const blockedInput: IceFloorMazeBlockedInput = {
      id: 0,
      direction: "down",
      from: 22,
      stopper: null,
    };
    let result: { current: HookResult };

    beforeEach(() => {
      result = renderRestoredPlay(
        mazeProblem,
        slideFromStart(mazeProblem, ["down"]),
        { blockedInput },
      );
    });

    test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      act(() => result.current.slide("down"));
      const { blockedInput: next } = result.current;

      expect(next).toMatchObject({ direction: "down" });
      expect(next?.id).not.toBe(blockedInput.id);
    });

    test("次に滑ると、成立しなかった入力を消すこと", () => {
      act(() => result.current.slide("right"));
      const { blockedInput, lastSlide } = result.current;

      expect(blockedInput).toBeNull();
      expect(lastSlide).toMatchObject({ from: 22, to: 23 });
    });
  });

  describe("詰みに入ってから、知らせる数より2回少なく滑った盤面の場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      result = renderRestoredPlay(
        mazeProblem,
        slideFromStart(mazeProblem, ["right"]),
        { deadlockedSlideCount: deadlockNoticeSlideCount - 2 },
      );
    });

    test("詰みのまま滑っても知らせないこと", () => {
      act(() => result.current.slide("left"));
      const { isTrapped } = result.current;

      expect(isTrapped).toBe(false);
    });
  });

  describe("詰みに入ってから、知らせる数より1回少なく滑った盤面の場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      result = renderRestoredPlay(
        mazeProblem,
        slideFromStart(mazeProblem, ["right"]),
        { deadlockedSlideCount: deadlockNoticeSlideCount - 1 },
      );
    });

    test("詰みのまま滑ると知らせ、知らせ始めた滑りとして渡すこと", () => {
      act(() => result.current.slide("left"));
      const { isTrapped, lastSlide } = result.current;

      expect(isTrapped).toBe(true);
      expect(lastSlide).toMatchObject({ entersTrap: true });
    });

    test("成立しない入力は滑りとして数えないこと", () => {
      act(() => result.current.slide("up"));
      const { isTrapped } = result.current;

      expect(isTrapped).toBe(false);
    });
  });

  describe("詰みの中を滑った後に知らせている盤面の場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      result = renderRestoredPlay(
        mazeProblem,
        slideFromStart(mazeProblem, ["right", "left"]),
        {
          deadlockedSlideCount: deadlockNoticeSlideCount,
          trapNoticed: true,
        },
      );
    });

    test("滑っても知らせ続け、知らせ始めた滑りとはしないこと", () => {
      act(() => result.current.slide("up"));
      const { isTrapped, lastSlide } = result.current;

      expect(isTrapped).toBe(true);
      expect(lastSlide).toMatchObject({ entersTrap: false });
    });

    test("待ったで1手戻しても知らせ続けること", () => {
      act(() => result.current.undo());
      const { position, isTrapped } = result.current;

      expect(position).toBe(19);
      expect(isTrapped).toBe(true);
    });
  });

  describe("詰みに入る滑りの後に知らせている盤面の場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      result = renderRestoredPlay(
        mazeProblem,
        slideFromStart(mazeProblem, ["right"]),
        { deadlockedSlideCount: deadlockNoticeSlideCount, trapNoticed: true },
      );
    });

    test("待ったで直前の位置へ戻し、総手数を減らさず待ったを数え、ゴールに止まれる状態まで戻ったので知らせをやめること", () => {
      act(() => result.current.undo());
      const { position, moveCount, undoCount, isTrapped, lastSlide } =
        result.current;

      expect(position).toBe(17);
      expect(moveCount).toBe(1);
      expect(undoCount).toBe(1);
      expect(isTrapped).toBe(false);
      expect(lastSlide).toBeNull();
    });
  });

  describe("下と右へ滑った盤面の場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      result = renderRestoredPlay(
        mazeProblem,
        slideFromStart(mazeProblem, ["down", "right"]),
      );
    });

    test("盤面を戻すで駒を開始位置へ戻し、総手数を引き継いで回数を数えること", () => {
      act(() => result.current.restart());
      const { position, moveCount, restartCount, canUndo, canRestart } =
        result.current;

      expect(position).toBe(17);
      expect(moveCount).toBe(2);
      expect(restartCount).toBe(1);
      expect(canUndo).toBe(false);
      expect(canRestart).toBe(false);
    });

    test("リセットで同じ問題の新しいプレイを始めること", () => {
      act(() => result.current.replay());
      const { problemIdentity, position, moveCount, restartCount } =
        result.current;

      expect(problemIdentity).toEqual(mazeProblem.identity);
      expect(position).toBe(17);
      expect(moveCount).toBe(0);
      expect(restartCount).toBe(0);
    });
  });

  describe("移れる状態が少ない詰みに入れる問題を渡した場合", () => {
    // G  1  #
    // 3  #  5
    // 6  7  S
    // #  #  11
    // 開始位置 8 から左・上の2手でゴール 0 に止まる。下は 11 で止まり、詰みの中は 11 と 5 を行き来するだけになる。
    const confinedProblem: IceFloorMazePooledProblem = {
      problem: {
        board: parseIceFloorMazeBoard(["..#", ".#.", "...", "##."]),
        start: 8,
        goal: 0,
      },
      identity: {
        generatorVersion: "3",
        seed: "ice-floor-maze-confined-deadlock",
        conditions: { width: 3, height: 4 },
      },
      optimalMoveCount: 2,
    };
    let result: { current: HookResult };

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useIceFloorMazePlay("1", confinedProblem),
      ));
    });

    test("詰みに入った滑りで知らせ、知らせ始めた滑りとして渡すこと", () => {
      act(() => result.current.slide("down"));
      const { isTrapped, lastSlide } = result.current;

      expect(isTrapped).toBe(true);
      expect(lastSlide).toMatchObject({ from: 8, to: 11, entersTrap: true });
    });
  });

  describe("右へ滑って待ったで戻してから、ゴールの1手前まで滑った盤面の場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      const undone = undoIceFloorMazeSession(
        slideFromStart(mazeProblem, ["right"]),
      );
      result = renderRestoredPlay(
        mazeProblem,
        slideFrom(undone, ["down", "right"]),
      );
    });

    test("ゴールで止まるとクリアして完成演出へ進み、クリアした手を直前の滑りで知らせること", () => {
      act(() => result.current.slide("up"));
      const { status, progress, lastSlide } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(lastSlide).toMatchObject({ isClearingMove: true });
    });

    test("ゴールで止まると、取り消した手も含む総手数と最短手数を結果に含めること", () => {
      act(() => result.current.slide("up"));
      const { result: playResult } = result.current;

      expect(playResult).toMatchObject({
        moveCount: 4,
        undoCount: 1,
        restartCount: 0,
        optimalMoveCount: 3,
        moveDelta: 1,
      });
    });

    test("ゴールで止まると、描くマスと要素の数を基準時間の元として結果に渡すこと", () => {
      act(() => result.current.slide("up"));
      const { result: playResult } = result.current;

      expect(playResult).toMatchObject({
        speedReference: { drawnCellCount: 25, elementCount: 0 },
      });
    });
  });

  describe("クリアした盤面を読み戻した場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      result = renderRestoredPlay(
        mazeProblem,
        slideFromStart(mazeProblem, ["down", "right", "up"]),
      );
    });

    test("それ以上の入力を受け付けないこと", () => {
      act(() => result.current.slide("down"));
      const { position, moveCount } = result.current;

      expect(position).toBe(18);
      expect(moveCount).toBe(3);
    });
  });

  describe("最初の問題を渡した場合", () => {
    const initialProblem: IceFloorMazePooledProblem = {
      problem: {
        board: parseIceFloorMazeBoard(["..#.", "....", "....", "...."]),
        start: 0,
        goal: 1,
      },
      identity: {
        generatorVersion: "3",
        seed: "ice-floor-maze-requested",
        conditions: { width: 4, height: 4 },
      },
      optimalMoveCount: 1,
    };
    let result: { current: HookResult };

    beforeEach(() => {
      ({ result } = renderHook(() => useIceFloorMazePlay("1", initialProblem)));
    });

    test("渡した問題の盤面・identity・最短手数で始めること", () => {
      const { board, goal, position, problemIdentity, optimalMoveCount } =
        result.current;

      expect({
        board,
        goal,
        position,
        problemIdentity,
        optimalMoveCount,
      }).toEqual({
        board: initialProblem.problem.board,
        goal: 1,
        position: 0,
        problemIdentity: initialProblem.identity,
        optimalMoveCount: 1,
      });
    });
  });

  describe("要素のある問題で、もろい岩を崩した盤面の場合", () => {
    // 0  1  b
    // 3  c  5
    // 6  7  8
    // 開始位置 0 から右へ滑るともろい岩 2 が崩れ、続けて下へ滑ると薄い氷 4 を通って割る。
    const elementProblem: IceFloorMazePooledProblem = {
      problem: {
        board: parseIceFloorMazeBoard(["..b", ".c.", "..."]),
        start: 0,
        goal: 8,
      },
      identity: {
        generatorVersion: "3",
        seed: "ice-floor-maze-elements",
        conditions: { width: 3, height: 3 },
      },
      optimalMoveCount: 2,
    };
    let result: { current: HookResult };

    beforeEach(() => {
      result = renderRestoredPlay(
        elementProblem,
        slideFromStart(elementProblem, ["right"]),
      );
    });

    test("薄い氷を通って割ると、割った薄い氷を直前の滑りで渡すこと", () => {
      act(() => result.current.slide("down"));
      const { lastSlide } = result.current;

      expect(lastSlide).toMatchObject({
        from: 1,
        to: 7,
        crumbledRock: null,
        crackedIce: [4],
      });
    });
  });

  describe("床のある問題を渡した場合", () => {
    // 0  o  2
    // 3  4  5
    // 6  7  8
    // 開始位置 0 から右へ滑ると床 1 に入って止まり、下へ滑ると 6 で止まる。
    const floorProblem: IceFloorMazePooledProblem = {
      problem: {
        board: parseIceFloorMazeBoard([".o.", "...", "..."]),
        start: 0,
        goal: 7,
      },
      identity: {
        generatorVersion: "3",
        seed: "ice-floor-maze-floor",
        conditions: { width: 3, height: 3 },
      },
      optimalMoveCount: 2,
    };
    let result: { current: HookResult };

    beforeEach(() => {
      ({ result } = renderHook(() => useIceFloorMazePlay("1", floorProblem)));
    });

    test("床に入って止まった滑りを直前の滑りで知らせること", () => {
      act(() => result.current.slide("right"));
      const { lastSlide } = result.current;

      expect(lastSlide).toMatchObject({ to: 1, stoppedOnFloor: true });
    });

    test("床でない所で止まった滑りでは知らせないこと", () => {
      act(() => result.current.slide("down"));
      const { lastSlide } = result.current;

      expect(lastSlide).toMatchObject({ to: 6, stoppedOnFloor: false });
    });
  });

  describe("隣のもろい岩へ押した場合", () => {
    // 0  b  2
    // 3  4  5
    // 6  7  8
    // 開始位置 0 から右は隣のもろい岩に阻まれて1マスも動けない。
    const pushedProblem: IceFloorMazePooledProblem = {
      problem: {
        board: parseIceFloorMazeBoard([".b.", "...", "..."]),
        start: 0,
        goal: 8,
      },
      identity: {
        generatorVersion: "3",
        seed: "ice-floor-maze-pushed",
        conditions: { width: 3, height: 3 },
      },
      optimalMoveCount: 2,
    };
    let result: { current: HookResult };

    beforeEach(() => {
      ({ result } = renderHook(() => useIceFloorMazePlay("3", pushedProblem)));
    });

    test("阻んだもろい岩のマスを渡すこと", () => {
      act(() => result.current.slide("right"));
      const { blockedInput } = result.current;

      expect(blockedInput).toMatchObject({ direction: "right", stopper: 1 });
    });
  });

  describe("雪のある問題の場合", () => {
    // 0  s  2
    // 3  4  5
    // s  7  8
    // 開始位置 0 から右へ滑ると雪 1 に入って雪を 2 へ押し出し、1 で止まる。
    // 0 から下へは雪 6 の先が盤面の外なので押し出せず、雪の手前の 3 で止まる。3 から下は1マスも動けない。
    const snowProblem: IceFloorMazePooledProblem = {
      problem: {
        board: parseIceFloorMazeBoard([".s.", "...", "s.."]),
        start: 0,
        goal: 5,
      },
      identity: {
        generatorVersion: "3",
        seed: "ice-floor-maze-snow",
        conditions: { width: 3, height: 3 },
      },
      optimalMoveCount: 3,
    };

    describe("駒が開始位置にいる場合", () => {
      let result: { current: HookResult };

      beforeEach(() => {
        ({ result } = renderHook(() => useIceFloorMazePlay("3", snowProblem)));
      });

      test("押し出した雪を直前の滑りで渡すこと", () => {
        act(() => result.current.slide("right"));
        const { lastSlide, position } = result.current;

        expect(lastSlide).toMatchObject({
          to: 1,
          pushedSnow: { from: 1, to: 2 },
          movedBlock: null,
          stoppedOnFloor: false,
        });
        expect(position).toBe(1);
      });
    });

    describe("押し出せない雪の手前で止まった盤面の場合", () => {
      let result: { current: HookResult };

      beforeEach(() => {
        result = renderRestoredPlay(
          snowProblem,
          slideFromStart(snowProblem, ["down"]),
        );
      });

      test("雪へ押すと阻んだ雪のマスを渡すこと", () => {
        act(() => result.current.slide("down"));
        const { blockedInput, position } = result.current;

        expect(position).toBe(3);
        expect(blockedInput).toMatchObject({ direction: "down", stopper: 6 });
      });
    });
  });

  describe("滑る氷の塊のある問題の場合", () => {
    // 0  1  m  3
    // 4  5  6  7
    // 8  9  10 11
    // 12 13 14 15
    // 開始位置 0 から右へ滑ると、1 から塊 2 を押して塊が外壁の手前の 3 まで滑り、駒は 2 で止まる。
    // 続けて右は隣の塊に阻まれて1マスも動けない。
    const blockProblem: IceFloorMazePooledProblem = {
      problem: {
        board: parseIceFloorMazeBoard(["..m.", "....", "....", "...."]),
        start: 0,
        goal: 15,
      },
      identity: {
        generatorVersion: "3",
        seed: "ice-floor-maze-block",
        conditions: { width: 4, height: 4 },
      },
      optimalMoveCount: 2,
    };

    describe("駒が開始位置にいる場合", () => {
      let result: { current: HookResult };

      beforeEach(() => {
        ({ result } = renderHook(() => useIceFloorMazePlay("3", blockProblem)));
      });

      test("始めたときの塊のマスを渡し、塊の元のマスを氷として渡すこと", () => {
        const { blocks, cells } = result.current;

        expect(blocks).toEqual([2]);
        expect(cells[2]).toBe("ice");
      });

      test("押して動かした塊を直前の滑りで渡すこと", () => {
        act(() => result.current.slide("right"));
        const { lastSlide, position } = result.current;

        expect(lastSlide).toMatchObject({
          to: 2,
          path: [1, 2],
          movedBlock: { from: 2, to: 3 },
          pushedSnow: null,
        });
        expect(position).toBe(2);
      });
    });

    describe("塊を押して隣に塊がある盤面の場合", () => {
      let result: { current: HookResult };

      beforeEach(() => {
        result = renderRestoredPlay(
          blockProblem,
          slideFromStart(blockProblem, ["right"]),
        );
      });

      test("隣の塊へ押すと、阻んだ塊のマスを渡すこと", () => {
        act(() => result.current.slide("right"));
        const { blockedInput } = result.current;

        expect(blockedInput).toMatchObject({ direction: "right", stopper: 3 });
      });
    });
  });

  describe("最初に避ける問題を渡し、最初に引いた seed がその問題を指す場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      vi.spyOn(problemSeed, "createProblemSeed")
        .mockReturnValueOnce("ice-floor-maze-avoided")
        .mockReturnValueOnce("ice-floor-maze-other");
      const avoidedProblemId = createProblemId({
        generatorVersion: "3",
        seed: "ice-floor-maze-avoided",
        conditions: { width: 5, height: 5 },
      });
      ({ result } = renderHook(() =>
        useIceFloorMazePlay("1", undefined, avoidedProblemId),
      ));
    });

    test("seed を引き直して避ける問題と別の問題で始めること", () => {
      const { problemIdentity } = result.current;

      expect(problemIdentity.seed).toBe("ice-floor-maze-other");
    });
  });

  describe("別の問題で最初に引いた seed が今と同じ問題を指す場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      vi.spyOn(problemSeed, "createProblemSeed")
        .mockReturnValueOnce("ice-floor-maze-current")
        .mockReturnValueOnce("ice-floor-maze-current")
        .mockReturnValueOnce("ice-floor-maze-other");
      ({ result } = renderHook(() => useIceFloorMazePlay("1")));
    });

    test("seed を引き直して今と別の問題を始めること", () => {
      act(() => result.current.startNewProblem());
      const { problemIdentity } = result.current;

      expect(problemIdentity.seed).toBe("ice-floor-maze-other");
    });
  });
});

describe("returnInPlay", () => {
  describe("詰みの中で滑りを数えていた状態から、詰みの状態へ戻った場合", () => {
    const current = createPlayState(
      mazeProblem,
      slideFromStart(mazeProblem, ["right", "left"]),
      { deadlockedSlideCount: deadlockNoticeSlideCount - 1 },
    );
    const returned = undoIceFloorMazeSession(current.session);

    test("知らせるまでの滑りを0から数え直すこと", () => {
      const { deadlockedSlideCount, trapNoticed } = returnInPlay(
        current,
        returned,
      );

      expect({ deadlockedSlideCount, trapNoticed }).toEqual({
        deadlockedSlideCount: 0,
        trapNoticed: false,
      });
    });
  });

  describe("詰みを知らせている状態から、ゴールに止まれる状態へ戻った場合", () => {
    const current = createPlayState(
      mazeProblem,
      slideFromStart(mazeProblem, ["right"]),
      { deadlockedSlideCount: deadlockNoticeSlideCount, trapNoticed: true },
    );
    const returned = restartIceFloorMazeSession(current.session);

    test("知らせをやめ、滑りを数えるのをやめること", () => {
      const { deadlockedSlideCount, trapNoticed } = returnInPlay(
        current,
        returned,
      );

      expect({ deadlockedSlideCount, trapNoticed }).toEqual({
        deadlockedSlideCount: null,
        trapNoticed: false,
      });
    });
  });
});

describe("replayInPlay", () => {
  const current = createPlayState(
    mazeProblem,
    slideFromStart(mazeProblem, ["right"]),
    {
      deadlockedSlideCount: deadlockNoticeSlideCount - 1,
      lastSlide: {
        id: 0,
        direction: "right",
        from: 17,
        to: 19,
        path: [18, 19],
        crumbledRock: null,
        crackedIce: [],
        pushedSnow: null,
        movedBlock: null,
        stoppedOnFloor: false,
        passedGoal: true,
        isClearingMove: false,
        entersTrap: false,
      },
      blockedInput: { id: 1, direction: "up", from: 19, stopper: 14 },
    },
  );
  const startedAt = current.session.startedAt + 1_000;

  test("同じ問題を開始位置から始め直し、詰みの数え方と直前の入力を消すこと", () => {
    const replayed = replayInPlay(current, startedAt);

    expect(replayed).toMatchObject({
      session: { startedAt, puzzleState: { position: 17 }, moveCount: 0 },
      deadlockedSlideCount: null,
      trapNoticed: false,
      lastSlide: null,
      blockedInput: null,
    });
  });
});
