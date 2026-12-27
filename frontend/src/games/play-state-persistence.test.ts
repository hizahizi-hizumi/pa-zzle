import { createProblemId } from "@pa-zzle/shared/problem-id";
import {
  discardSavedPlay,
  hasSavedPlay,
  pauseSavedPlay,
  replacesUnreadablePlay,
  restorePlayState,
  savePlayState,
} from "@/games/play-state-persistence";
import type { GameSession } from "@/games/session";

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
      ["時計を止めた時間が数ではない", { ...played.session, pausedMs: "1" }],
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

describe("pauseSavedPlay", () => {
  let resume: (() => void) | undefined;

  function readPausedMs(at: number): number | undefined {
    vi.setSystemTime(at);
    const { session }: { session: GameSession<unknown, unknown> } =
      restoreTestPlay(problemId, at);
    return session.pausedMs;
  }

  function pauseAt(at: number, id = problemId) {
    vi.setSystemTime(at);
    resume = pauseSavedPlay("test-game", id);
  }

  function resumeAt(at: number) {
    vi.setSystemTime(at);
    resume?.();
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: 1_000 });
    window.sessionStorage.clear();
    savePlayState("test-game", problemId, newPlay(1_000));
  });

  afterEach(() => {
    resume?.();
    window.sessionStorage.clear();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test("止めている間に読み戻しても、それまで止めた時間が分かること", () => {
    pauseAt(2_000);
    const pausedMs = readPausedMs(5_000);

    expect(pausedMs).toBe(3_000);
  });

  test("続けて止めた時間を合わせ、間の動いていた時間を含めないこと", () => {
    pauseAt(2_000);
    resumeAt(3_000);
    pauseAt(4_000);
    resumeAt(6_000);
    const pausedMs = readPausedMs(9_000);

    expect(pausedMs).toBe(3_000);
  });

  test("ページが無い間は止めないこと", () => {
    pauseAt(2_000);
    vi.setSystemTime(3_000);
    window.dispatchEvent(new PageTransitionEvent("pagehide"));
    vi.setSystemTime(6_000);
    window.dispatchEvent(new PageTransitionEvent("pageshow"));
    const pausedMs = readPausedMs(7_000);

    expect(pausedMs).toBe(2_000);
  });

  describe("止めている途中で画面が隠れる場合", () => {
    let visibility: DocumentVisibilityState;

    function setVisibilityAt(at: number, next: DocumentVisibilityState) {
      vi.setSystemTime(at);
      visibility = next;
      document.dispatchEvent(new Event("visibilitychange"));
    }

    beforeEach(() => {
      visibility = "visible";
      vi.spyOn(document, "visibilityState", "get").mockImplementation(
        () => visibility,
      );
    });

    test("隠れている間は止めないこと", () => {
      pauseAt(2_000);
      setVisibilityAt(3_000, "hidden");
      setVisibilityAt(6_000, "visible");
      const pausedMs = readPausedMs(7_000);

      expect(pausedMs).toBe(2_000);
    });
  });

  test("止めている間に端末の時計が戻っても、時間を足さないこと", () => {
    pauseAt(2_000);
    resumeAt(1_500);
    const pausedMs = readPausedMs(9_000);

    expect(pausedMs).toBeUndefined();
  });

  test("保存した途中のプレイと違う問題では、時計を止めないこと", () => {
    pauseAt(2_000, "different-id");
    resumeAt(5_000);
    const pausedMs = readPausedMs(6_000);

    expect(pausedMs).toBeUndefined();
  });

  describe("時計を止めている途中でアプリが落ちていた場合", () => {
    beforeEach(() => {
      window.sessionStorage.setItem(
        "pa-zzle.active-play.v1.test-game",
        JSON.stringify({ problemId, state: newPlay(1_000), pausedAt: 1_500 }),
      );
    });

    test("落ちていた間を、止めた時間に含めないこと", () => {
      pauseAt(7_000);
      resumeAt(8_000);
      const pausedMs = readPausedMs(9_000);

      expect(pausedMs).toBe(1_000);
    });
  });

  describe("前に時計を止めたプレイの続きの場合", () => {
    beforeEach(() => {
      const play = newPlay(1_000);
      const session = { ...play.session, pausedMs: 1_000 };
      savePlayState("test-game", problemId, { ...play, session });
    });

    test("前に止めた時間へ足すこと", () => {
      pauseAt(5_000);
      resumeAt(7_000);
      const pausedMs = readPausedMs(9_000);

      expect(pausedMs).toBe(3_000);
    });
  });

  describe("クリアしたプレイの場合", () => {
    beforeEach(() => {
      const play = newPlay(1_000);
      const session = {
        ...play.session,
        status: "cleared" as const,
        clearedAt: 1_800,
      };
      savePlayState("test-game", problemId, { ...play, session });
    });

    test("経過時間を変えないこと", () => {
      pauseAt(2_000);
      resumeAt(5_000);
      const pausedMs = readPausedMs(6_000);

      expect(pausedMs).toBeUndefined();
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
