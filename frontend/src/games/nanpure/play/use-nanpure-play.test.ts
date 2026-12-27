import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import {
  _private,
  type NanpureOperation,
  useNanpurePlay,
} from "@/games/nanpure/play/use-nanpure-play";
import { selectNanpureProblemForDifficulty } from "@/games/nanpure/problem-selection";
import type { NanpureDigit } from "@/games/nanpure/puzzle/board";
import {
  createNanpureSession,
  enterNanpureSessionDigit,
  type NanpureSession,
  toggleNanpureSessionNote,
} from "@/games/nanpure/session/session";
import { savePlayState } from "@/games/play-state-persistence";

afterEach(() => {
  cleanup();
});

type HookResult = ReturnType<typeof useNanpurePlay>;

const { createPlayState } = _private;

describe("useNanpurePlay", () => {
  describe("問題を渡した場合", () => {
    const difficulty = "3";
    const selected = selectNanpureProblemForDifficulty(
      difficulty,
      "nanpure-selection-3",
    );
    let result: { current: HookResult };

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useNanpurePlay(
          difficulty,
          selected,
          createProblemId(selected.identity),
        ),
      ));
    });

    test("渡した問題でプレイを開始すること", () => {
      const { clues, problemIdentity } = result.current;

      expect(problemIdentity).toEqual(selected.identity);
      expect(clues).toEqual(selected.problem.clues);
    });
  });

  describe("空きマスを選んだ盤面の場合", () => {
    const pooled = selectNanpureProblemForDifficulty(
      "2",
      "nanpure-selection-2",
    );
    const { problem } = pooled;
    const problemId = createProblemId(pooled.identity);
    const emptyCellIndex = problem.clues.indexOf(null);
    const correctDigit = problem.solution[emptyCellIndex] ?? 1;
    const wrongDigit: NanpureDigit = correctDigit === 1 ? 2 : 1;

    function renderRestoredPlay(
      session: NanpureSession,
      {
        selectedCellIndex = emptyCellIndex,
        notesMode = false,
        operation = null,
      }: {
        selectedCellIndex?: number;
        notesMode?: boolean;
        operation?: NanpureOperation | null;
      } = {},
    ): { current: HookResult } {
      savePlayState("nanpure", problemId, {
        ...createPlayState(pooled, session.startedAt),
        session,
        selectedCellIndex,
        notesMode,
        operation,
      } satisfies ReturnType<typeof createPlayState>);
      return renderHook(() => useNanpurePlay("2", pooled, problemId)).result;
    }

    describe("数字を入れる前の場合", () => {
      let result: { current: HookResult };

      beforeEach(() => {
        result = renderRestoredPlay(createNanpureSession(problem, Date.now()));
      });

      test("操作する前は操作を知らせないこと", () => {
        const { operation } = result.current;

        expect(operation).toBeNull();
      });

      test("解の数字の入力を数字の入力として知らせること", () => {
        act(() => result.current.inputDigit(correctDigit));
        const { operation } = result.current;

        expect(operation?.type).toBe("digit-entered");
      });

      describe("数字を1つ入れた場合", () => {
        let firstId: number | undefined;

        beforeEach(() => {
          act(() => result.current.inputDigit(correctDigit));
          firstId = result.current.operation?.id;
        });

        test("続けて別の数字を入れると、前の知らせと別の id で知らせること", () => {
          act(() => result.current.inputDigit(wrongDigit));
          const { operation } = result.current;

          expect(operation?.id).not.toBe(firstId);
        });
      });

      test("解と異なる数字の入力をミスに数えた入力として知らせること", () => {
        act(() => result.current.inputDigit(wrongDigit));
        const { operation, mistakeCount } = result.current;

        expect(operation?.type).toBe("mistake-entered");
        expect(mistakeCount).toBe(1);
      });
    });

    describe("解の数字を入れた場合", () => {
      const enteredOperation: NanpureOperation = {
        id: 0,
        type: "digit-entered",
      };
      let result: { current: HookResult };
      let restoredOperation: NanpureOperation | null;

      beforeEach(() => {
        const startedAt = Date.now();
        result = renderRestoredPlay(
          enterNanpureSessionDigit(
            createNanpureSession(problem, startedAt),
            emptyCellIndex,
            correctDigit,
            startedAt,
          ),
          { operation: enteredOperation },
        );
        restoredOperation = result.current.operation;
      });

      test("同じ数字の入力を操作として知らせず、前の知らせをそのまま残すこと", () => {
        act(() => result.current.inputDigit(correctDigit));
        const { operation } = result.current;

        expect(operation).toBe(restoredOperation);
      });

      test("数字を消すと操作の知らせを消すこと", () => {
        act(() => result.current.erase());
        const { operation } = result.current;

        expect(operation).toBeNull();
      });

      test("待ったで操作の知らせを消すこと", () => {
        act(() => result.current.undo());
        const { operation } = result.current;

        expect(operation).toBeNull();
      });
    });

    describe("メモの入力に切り替えた場合", () => {
      let result: { current: HookResult };

      beforeEach(() => {
        result = renderRestoredPlay(createNanpureSession(problem, Date.now()), {
          notesMode: true,
        });
      });

      test("メモの書き込みをメモの追加として知らせること", () => {
        act(() => result.current.inputDigit(correctDigit));
        const { operation } = result.current;

        expect(operation?.type).toBe("note-added");
      });
    });

    describe("メモを書いた場合", () => {
      const noteAdded: NanpureOperation = { id: 0, type: "note-added" };
      let result: { current: HookResult };

      beforeEach(() => {
        result = renderRestoredPlay(
          toggleNanpureSessionNote(
            createNanpureSession(problem, Date.now()),
            emptyCellIndex,
            correctDigit,
          ),
          { notesMode: true, operation: noteAdded },
        );
      });

      test("同じ数字をもう一度押すと、メモの削除として、開き直す前の知らせと別の番号で知らせること", () => {
        act(() => result.current.inputDigit(correctDigit));
        const { operation } = result.current;

        expect(operation).toMatchObject({ type: "note-removed" });
        expect(operation?.id).not.toBe(noteAdded.id);
      });
    });

    describe("最後の空きマスだけを残して解の数字を入れた場合", () => {
      const emptyCellIndices = problem.clues.flatMap((clue, cellIndex) =>
        clue === null ? [cellIndex] : [],
      );
      const lastCellIndex = emptyCellIndices.at(-1)!;
      let result: { current: HookResult };

      beforeEach(() => {
        const startedAt = Date.now();
        const session = emptyCellIndices
          .slice(0, -1)
          .reduce(
            (current, cellIndex) =>
              enterNanpureSessionDigit(
                current,
                cellIndex,
                problem.solution[cellIndex]!,
                startedAt,
              ),
            createNanpureSession(problem, startedAt),
          );
        result = renderRestoredPlay(session, {
          selectedCellIndex: lastCellIndex,
        });
      });

      test("最後の数字を入れると完成状態を見せる段階へ進み、評価を返すこと", () => {
        act(() => result.current.inputDigit(problem.solution[lastCellIndex]!));
        const { status, progress, result: playResult } = result.current;

        expect(status).toBe("cleared");
        expect(progress).toBe("clearing");
        expect(playResult).not.toBeNull();
      });
    });
  });
});
