import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import { savePlayState } from "@/games/play-state-persistence";
import {
  _private,
  TSUME_REVERSI_WHITE_MOVE_DELAY_MS,
  useTsumeReversiPlay,
} from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import { toTsumeReversiPooledProblem } from "@/games/tsume-reversi/problem/problem-pool";
import type { TsumeReversiOperation } from "@/games/tsume-reversi/session/operation";
import {
  createTsumeReversiSession,
  placeTsumeReversiSessionStone,
  playTsumeReversiSessionWhiteMove,
  type TsumeReversiSession,
} from "@/games/tsume-reversi/session/session";

const savedPlayKey = "pa-zzle.active-play.v1.tsume-reversi";
/** 32 は正しい手で白が休みになり、続けて 23 に置くとクリアする。始めに 23 に置くと、白が 11 に打ち返す。 */
const pooledProblem = toTsumeReversiPooledProblem([
  0,
  "BBBBBB/BBBBB./BBBBBB/BBBBB./BBWWWW/.B.B.B",
  2,
  0,
  2,
]);
const problemId = createProblemId(pooledProblem.identity);
const initialSession = createTsumeReversiSession(pooledProblem.problem, 1_000);
const passedSession = placeTsumeReversiSessionStone(initialSession, 32, 2_000);
const clearedSession = placeTsumeReversiSessionStone(passedSession, 23, 3_000);
const awaitingWhite = placeTsumeReversiSessionStone(initialSession, 23, 2_000);
const afterReply = playTsumeReversiSessionWhiteMove(awaitingWhite);
const awaitingWhiteTwice = placeTsumeReversiSessionStone(afterReply, 32, 4_000);

/** 34 と 32 に置くと、6行1列の空きを残して、どちらも打てなくなる。 */
const stuck = playTsumeReversiSessionWhiteMove(
  placeTsumeReversiSessionStone(
    playTsumeReversiSessionWhiteMove(
      placeTsumeReversiSessionStone(initialSession, 34, 2_000),
    ),
    32,
    4_000,
  ),
);
const stuckEmptyCell = 30;

const { createPlayState } = _private;

type HookResult = { current: ReturnType<typeof useTsumeReversiPlay> };

function renderPlay() {
  return renderHook(() => useTsumeReversiPlay("1", pooledProblem, problemId));
}

function renderRestoredPlay(
  session: TsumeReversiSession,
  operation: TsumeReversiOperation | null = null,
): HookResult {
  savePlayState("tsume-reversi", problemId, {
    ...createPlayState(pooledProblem, session.startedAt),
    session,
    operation,
  } satisfies ReturnType<typeof createPlayState>);
  return renderPlay().result;
}

function waitForWhite(): void {
  act(() => {
    vi.advanceTimersByTime(TSUME_REVERSI_WHITE_MOVE_DELAY_MS);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.sessionStorage.clear();
});

describe("useTsumeReversiPlay", () => {
  describe("始めたばかりの盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderPlay());
    });

    test("始めの盤を渡し、待ったも盤面を戻すもできないこと", () => {
      const { board, phase, canUndo, canRestart } = result.current;

      expect(board).toEqual(pooledProblem.problem.initialBoard);
      expect(phase).toBe("black");
      expect(canUndo).toBe(false);
      expect(canRestart).toBe(false);
    });

    test("石を置くと、置いた手を知らせ、待ったと盤面を戻すができるようになること", () => {
      act(() => result.current.placeStone(23));
      const { board, operation, canUndo, canRestart } = result.current;

      expect(board).toEqual(awaitingWhite.puzzleState);
      expect(operation).toMatchObject({
        type: "placed",
        placement: { side: "black", cellIndex: 23 },
      });
      expect(canUndo).toBe(true);
      expect(canRestart).toBe(true);
    });

    test("置けないマスを押すと、盤を変えずに、押したマスを知らせること", () => {
      act(() => result.current.placeStone(30));
      const { board, operation, canUndo } = result.current;

      expect(board).toEqual(pooledProblem.problem.initialBoard);
      expect(operation).toMatchObject({ type: "rejected", cellIndex: 30 });
      expect(canUndo).toBe(false);
    });

    test("石のあるマスを押しても、何も知らせないこと", () => {
      act(() => result.current.placeStone(0));
      const { operation } = result.current;

      expect(operation).toBeNull();
    });

    test("白が休みになる手の後は、続けて置いた2手目も受けること", () => {
      act(() => {
        result.current.placeStone(32);
        result.current.placeStone(23);
      });
      const { status } = result.current;

      expect(status).toBe("cleared");
    });
  });

  describe("白の番の盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(awaitingWhite);
    });

    test("間を置いてから白が打ち、白の手を知らせて黒の番にすること", () => {
      act(() => {
        vi.advanceTimersByTime(TSUME_REVERSI_WHITE_MOVE_DELAY_MS - 1);
      });
      const boardBefore = result.current.board;
      act(() => {
        vi.advanceTimersByTime(1);
      });
      const { board, phase, operation } = result.current;

      expect(boardBefore).toEqual(awaitingWhite.puzzleState);
      expect(board).toEqual(afterReply.puzzleState);
      expect(phase).toBe("black");
      expect(operation).toMatchObject({
        type: "placed",
        placement: { side: "white", cellIndex: 11 },
      });
    });

    test("マスを押しても、置けないとも知らせずに捨て、白が打った後にも置かないこと", () => {
      act(() => result.current.placeStone(32));
      const { operation } = result.current;
      waitForWhite();
      const { board } = result.current;

      expect(operation).toBeNull();
      expect(board).toEqual(afterReply.puzzleState);
    });

    test("待ったをすると、白の手を止めて、黒が打つ前に戻すこと", () => {
      act(() => result.current.undo());
      waitForWhite();
      const { board, phase, operation } = result.current;

      expect(board).toEqual(pooledProblem.problem.initialBoard);
      expect(phase).toBe("black");
      expect(operation).toBeNull();
    });

    test("盤面を戻すと、白の手を止めて、始めの盤に戻すこと", () => {
      act(() => result.current.restart());
      waitForWhite();
      const { board, phase } = result.current;

      expect(board).toEqual(pooledProblem.problem.initialBoard);
      expect(phase).toBe("black");
    });

    test("待ったで戻してすぐ同じ手を打つと、白が打つまでの間を初めから置き直すこと", () => {
      act(() => {
        vi.advanceTimersByTime(TSUME_REVERSI_WHITE_MOVE_DELAY_MS - 1);
      });
      act(() => result.current.undo());
      act(() => result.current.placeStone(23));
      act(() => {
        vi.advanceTimersByTime(TSUME_REVERSI_WHITE_MOVE_DELAY_MS - 1);
      });
      const { phase } = result.current;

      expect(phase).toBe("white");
    });

    test("リセットすると、白の手を止めて、新しいプレイを黒の番から始めること", () => {
      act(() => result.current.replay());
      waitForWhite();
      const { board, session } = result.current;

      expect(board).toEqual(pooledProblem.problem.initialBoard);
      expect(session.blackTurns).toEqual([]);
    });
  });

  describe("白の番の間に画面を離れた場合", () => {
    beforeEach(() => {
      renderRestoredPlay(awaitingWhite);
      cleanup();
    });

    test("離れている間は白が打たず、開き直すと間を置いて白が打つこと", () => {
      waitForWhite();
      const { result } = renderPlay();
      const reopenedPhase = result.current.phase;
      waitForWhite();
      const { board } = result.current;

      expect(reopenedPhase).toBe("white");
      expect(board).toEqual(afterReply.puzzleState);
    });
  });

  describe("黒が休みになり、白が続けて打つ盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(awaitingWhiteTwice);
    });

    test("白が1手ずつ間を置いて打ち、どちらも打てなくなったら終わりを知らせ、待ったはできること", () => {
      waitForWhite();
      const { phase: phaseAfterFirst, passedSide } = result.current;
      waitForWhite();
      const { phase, canUndo } = result.current;

      expect(phaseAfterFirst).toBe("white");
      expect(passedSide).toBe("black");
      expect(phase).toBe("stuck");
      expect(canUndo).toBe(true);
    });
  });

  describe("どちらも打てない盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(stuck);
    });

    test("空きマスを押すと、盤を変えずに、置けないことを知らせること", () => {
      act(() => result.current.placeStone(stuckEmptyCell));
      const { board, operation } = result.current;

      expect(board).toEqual(stuck.puzzleState);
      expect(operation).toMatchObject({
        type: "rejected",
        cellIndex: stuckEmptyCell,
      });
    });

    test("石のあるマスを押しても、置けないことを知らせること", () => {
      act(() => result.current.placeStone(0));
      const { operation } = result.current;

      expect(operation).toMatchObject({ type: "rejected", cellIndex: 0 });
    });
  });

  describe("はずれの手を打って白が打ち返した盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(afterReply, {
        id: 4,
        type: "placed",
        placement: afterReply.lastPlacement!,
      });
    });

    test("保存した内容に、正しい手を打ったときに無い項目を作らず、結果も返さないこと", () => {
      const saved = JSON.parse(window.sessionStorage.getItem(savedPlayKey)!);
      const { result: playResult } = result.current;

      expect(Object.keys(saved.state.session).sort()).toEqual(
        Object.keys(passedSession).sort(),
      );
      expect(Object.keys(saved.state.session.history[0]).sort()).toEqual(
        Object.keys(passedSession.history[0]!).sort(),
      );
      expect(Object.keys(saved.state.session.blackTurns[0]).sort()).toEqual(
        Object.keys(passedSession.blackTurns[0]!).sort(),
      );
      expect(playResult).toBeNull();
    });

    test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      act(() => result.current.placeStone(32));
      const { operation } = result.current;

      expect(operation?.id).toBeGreaterThan(4);
    });
  });

  describe("白が休みになった盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(passedSession);
    });

    test("最後の白を返すと、完成演出へ進み、問題の作業の量で結果を作ること", () => {
      act(() => result.current.placeStone(23));
      const { status, progress, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult).toMatchObject({
        wrongMoveCount: 0,
        workload: { blackTurnCount: 2, whiteReplyCount: 0, readMoveCount: 2 },
      });
    });
  });

  describe("クリアした盤面を読み戻した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(clearedSession);
    });

    test("待ったをしても盤面を変えないこと", () => {
      act(() => result.current.undo());
      const { board, progress } = result.current;

      expect(board).toEqual(clearedSession.puzzleState);
      expect(progress).toBe("result");
    });
  });

  describe("今の版で読めない内容を保存していた場合", () => {
    beforeEach(() => {
      renderRestoredPlay(afterReply);
      cleanup();
      const saved = JSON.parse(window.sessionStorage.getItem(savedPlayKey)!);
      Reflect.deleteProperty(saved.state.session.history[0], "board");
      window.sessionStorage.setItem(savedPlayKey, JSON.stringify(saved));
    });

    test("開き直すと、保存した内容を使わず始めの盤から始めること", () => {
      const { result } = renderPlay();
      const { board, session } = result.current;

      expect(board).toEqual(pooledProblem.problem.initialBoard);
      expect(session.history).toEqual([]);
    });
  });
});
