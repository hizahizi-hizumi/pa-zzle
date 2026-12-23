import {
  discardSavedPlay,
  hasSavedPlay,
  replacesUnreadablePlay,
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";

const identity = { seed: "saved-problem" };
const problemId = createProblemId(identity);

function newPlay(startedAt: number) {
  return {
    problemIdentity: identity,
    progress: "playing" as const,
    session: {
      problem: { number: 42 },
      puzzleState: [0, 0],
      status: "playing" as const,
      startedAt,
      clearedAt: null,
      history: [] as number[][],
      undoCount: 0,
    },
  };
}

function restoreTestPlay(id: string, startedAt: number) {
  return restorePlayState("test-game", id, () => newPlay(startedAt), {
    createHistoryEntry: ({ puzzleState }) => puzzleState,
  });
}

describe("restorePlayState / savePlayState", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  describe("同じ問題を再び開く場合", () => {
    const played = {
      ...newPlay(1000),
      session: {
        ...newPlay(1000).session,
        puzzleState: [1, 0],
        history: [[0, 0]],
        undoCount: 3,
      },
    };

    test("再読み込みを挟んでも盤面、待った履歴、計数、開始時刻を維持すること", () => {
      savePlayState("test-game", problemId, played);
      const resumed = restoreTestPlay(problemId, 9000);
      const replaced = replacesUnreadablePlay(resumed.session);

      expect(resumed.session).toMatchObject({
        startedAt: 1000,
        puzzleState: [1, 0],
        history: [[0, 0]],
        undoCount: 3,
      });
      expect(replaced).toBe(false);
    });

    test("別問題を開いたときは以前の状態を引き継がないこと", () => {
      savePlayState("test-game", problemId, played);
      const next = restoreTestPlay("different-id", 2000);
      const replaced = replacesUnreadablePlay(next.session);

      expect(next.session.startedAt).toBe(2000);
      expect(replaced).toBe(false);
    });
  });

  describe("アプリの更新で保存した内容を読めなくなった場合", () => {
    const played = newPlay(1000);
    const { undoCount: _undoCount, ...withoutUndoCount } = played.session;
    const cases = [
      ["回数の項目が無い", withoutUndoCount],
      ["履歴の1手分の種類が違う", { ...played.session, history: [{}] }],
      ["問題が違う", { ...played.session, problem: { number: 7 } }],
    ] as const;

    describe.each(cases)("%s場合", (_, session) => {
      beforeEach(() => {
        window.sessionStorage.setItem(
          "pa-zzle.active-play.v1.test-game",
          JSON.stringify({ problemId, state: { ...played, session } }),
        );
      });

      test("保存内容を捨てて新しい盤面を開始し、捨てたことが分かること", () => {
        const next = restoreTestPlay(problemId, 5000);
        const replaced = replacesUnreadablePlay(next.session);

        expect(next).toEqual(newPlay(5000));
        expect(replaced).toBe(true);
      });
    });
  });

  describe("保存内容が破損している場合", () => {
    beforeEach(() => {
      window.sessionStorage.setItem(
        "pa-zzle.active-play.v1.test-game",
        "{broken",
      );
    });

    test("新しい盤面を開始すること", () => {
      const next = restoreTestPlay(problemId, 3000);

      expect(next.session.startedAt).toBe(3000);
    });
  });

  describe("保存領域へ書き込めない場合", () => {
    beforeEach(() => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new Error("quota exceeded");
      });
    });

    test("プレイを継続できること", () => {
      savePlayState("test-game", problemId, newPlay(4000));
      const next = restoreTestPlay(problemId, 4000);

      expect(next.session.startedAt).toBe(4000);
    });
  });
});

describe("discardSavedPlay", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    savePlayState("test-game", problemId, newPlay(1000));
    savePlayState("other-game", problemId, newPlay(1000));
  });

  test("指定したゲームの保存だけを消すこと", () => {
    discardSavedPlay("test-game");
    const saved = ["test-game", "other-game"].map((gameId) =>
      hasSavedPlay(gameId, problemId),
    );

    expect(saved).toEqual([false, true]);
  });
});
