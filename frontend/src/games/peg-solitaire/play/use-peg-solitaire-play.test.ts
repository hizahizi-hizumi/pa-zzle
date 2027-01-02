import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import {
  _private,
  usePegSolitairePlay,
} from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import type { PegSolitairePooledProblem } from "@/games/peg-solitaire/problem/problem-pool";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";
import {
  createPegSolitaireSession,
  jumpPegSolitaireSession,
} from "@/games/peg-solitaire/session/session";
import { savePlayState } from "@/games/play-state-persistence";

/** 穴の番号は左から 0〜6。1→3、4→2 と跳ぶと1つになる。2→0 と跳ぶと行き詰まる。 */
const { board, pegs: initialPegs } = parsePegSolitaireGrid([".##.#.."]);
const pooledProblem: PegSolitairePooledProblem = {
  problem: { board, initialPegs },
  identity: {
    generatorVersion: "1",
    seed: "use-peg-solitaire-play",
    conditions: { pegCount: 3 },
  },
  workload: { pegCount: 3, readPositionCount: 2 },
};
const problemId = createProblemId(pooledProblem.identity);
const initialSession = createPegSolitaireSession(pooledProblem.problem, 1_000);
const jumpedSession = jumpPegSolitaireSession(
  initialSession,
  { from: 1, to: 3 },
  2_000,
);
const clearedSession = jumpPegSolitaireSession(
  jumpedSession,
  { from: 4, to: 2 },
  3_000,
);

const { createPlayState } = _private;

type PlayState = ReturnType<typeof createPlayState>;
type HookResult = { current: ReturnType<typeof usePegSolitairePlay> };

function renderRestoredPlay(change: Partial<PlayState>): HookResult {
  savePlayState("peg-solitaire", problemId, {
    ...createPlayState(pooledProblem, 1_000),
    ...change,
  } satisfies PlayState);
  return renderHook(() => usePegSolitairePlay("1", pooledProblem, problemId))
    .result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("usePegSolitairePlay", () => {
  describe("始めたばかりの盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        usePegSolitairePlay("1", pooledProblem, problemId),
      ));
    });

    test("始めの並びを渡し、待ったも盤面を戻すも使えないこと", () => {
      const { pegs, canUndo, canRestart, isStuck } = result.current;

      expect(pegs).toEqual(initialPegs);
      expect({ canUndo, canRestart, isStuck }).toEqual({
        canUndo: false,
        canRestart: false,
        isStuck: false,
      });
    });

    test("描き直す前に続けてペグと穴を押しても、選んだペグを跳ばすこと", () => {
      act(() => {
        result.current.operate({ type: "press", holeIndex: 1 });
        result.current.operate({ type: "press", holeIndex: 3 });
      });
      const { pegs, selectedHoleIndex, operation, canUndo } = result.current;

      expect(pegs).toEqual(jumpedSession.puzzleState);
      expect(selectedHoleIndex).toBeNull();
      expect(operation).toMatchObject({
        type: "jumped",
        jump: { from: 1, over: 2, to: 3 },
      });
      expect(canUndo).toBe(true);
    });

    test("同じ跳べない穴を続けて押しても、別の操作として知らせること", () => {
      act(() => result.current.operate({ type: "press", holeIndex: 1 }));
      const ids = [5, 5].map((holeIndex) => {
        act(() => result.current.operate({ type: "press", holeIndex }));
        return result.current.operation?.id;
      });

      expect(new Set(ids).size).toBe(2);
      expect(result.current.selectedHoleIndex).toBe(1);
    });

    test("どのペグも跳べなくなると、行き詰まりを知らせること", () => {
      act(() => result.current.operate({ type: "drop", from: 2, to: 0 }));
      const { isStuck, progress } = result.current;

      expect(isStuck).toBe(true);
      expect(progress).toBe("playing");
    });
  });

  describe("1手跳んで、次のペグを選んだ盤面を読み戻した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay({
        session: jumpedSession,
        selectedHoleIndex: 4,
        operation: { id: 3, type: "peg-selected", holeIndex: 4 },
      });
    });

    test("選んだペグを残し、前の操作の動きはもう一度出さないこと", () => {
      const { selectedHoleIndex, operation } = result.current;

      expect(selectedHoleIndex).toBe(4);
      expect(operation).toBeNull();
    });

    test.each([
      ["待った", "undo", { undoCount: 1, restartCount: 0 }],
      ["盤面を戻す", "restart", { undoCount: 0, restartCount: 1 }],
    ] as const)(
      "%sと、始めの並びに戻し、選ぶのをやめ、取り消した手を数えること",
      (_, operationName, counts) => {
        act(() => result.current[operationName]());
        const { pegs, selectedHoleIndex, session } = result.current;

        expect(pegs).toEqual(initialPegs);
        expect(selectedHoleIndex).toBeNull();
        expect(session).toMatchObject({ ...counts, retractedJumpCount: 1 });
      },
    );

    test("最後の1つになると、完成演出へ進み、問題の量から結果を作ること", () => {
      act(() => result.current.operate({ type: "press", holeIndex: 2 }));
      const { status, progress, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult).toMatchObject({
        retractedJumpCount: 0,
        workload: { pegCount: 3, readPositionCount: 2 },
        speedRule: { fullScoreMs: 36_000 },
      });
    });
  });

  describe("クリアした盤面を読み戻した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay({ session: clearedSession });
    });

    test("押しても盤面を変えないこと", () => {
      act(() => result.current.operate({ type: "press", holeIndex: 2 }));
      const { pegs, selectedHoleIndex } = result.current;

      expect(pegs).toEqual(clearedSession.puzzleState);
      expect(selectedHoleIndex).toBeNull();
    });

    test("同じ問題を新しいプレイとして始め直せること", () => {
      act(() => result.current.replay());
      const { pegs, progress, session } = result.current;

      expect(pegs).toEqual(initialPegs);
      expect(progress).toBe("playing");
      expect(session.history).toEqual([]);
    });
  });
});
