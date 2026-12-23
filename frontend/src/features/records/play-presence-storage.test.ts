import { startPlayAttempt } from "@/features/records/play-attempt-storage";
import {
  measureNotThinkingTimes,
  type PlayPresence,
} from "@/features/records/play-presence";
import {
  enterHowToPlay,
  enterPlay,
  readPlayPresence,
} from "@/features/records/play-presence-storage";
import { appendPlayRecord } from "@/features/records/storage";

const play = { gameId: "test-game", startedAt: 1_000 };

let visibility: DocumentVisibilityState;
let leaveScreen: (() => void) | undefined;

function setNow(now: number) {
  vi.mocked(Date.now).mockReturnValue(now);
}

function setVisibility(next: DocumentVisibilityState) {
  visibility = next;
  document.dispatchEvent(new Event("visibilitychange"));
}

function measure(presence: PlayPresence | null, endedAt: number) {
  return presence && measureNotThinkingTimes(presence, endedAt);
}

beforeEach(() => {
  window.localStorage.clear();
  visibility = "visible";
  vi.spyOn(Date, "now").mockReturnValue(1_000);
  vi.spyOn(document, "visibilityState", "get").mockImplementation(
    () => visibility,
  );
  leaveScreen = enterPlay(play);
});

afterEach(() => {
  leaveScreen?.();
  vi.restoreAllMocks();
});

describe("enterPlay", () => {
  describe("画面が隠れている場合", () => {
    beforeEach(() => {
      setNow(3_000);
      setVisibility("hidden");
    });

    test("見えるまでの間を、離れていた時間に数えること", () => {
      setNow(7_000);
      setVisibility("visible");
      const times = measure(readPlayPresence(play), 9_000);

      expect(times).toEqual({ awayMs: 4_000, howToPlayMs: 0 });
    });
  });

  describe("ページを離れた場合", () => {
    beforeEach(() => {
      setNow(3_000);
      window.dispatchEvent(new PageTransitionEvent("pagehide"));
      leaveScreen?.();
      setNow(5_000);
    });

    test("戻るまでの間を、離れていた時間に数えること", () => {
      leaveScreen = enterPlay(play);
      const times = measure(readPlayPresence(play), 9_000);

      expect(times).toEqual({ awayMs: 2_000, howToPlayMs: 0 });
    });
  });

  describe("古いプレイの画面を残したまま、同じゲームの別のプレイを始めた場合", () => {
    const nextPlay = { ...play, startedAt: 4_000 };
    let leaveNextPlay: () => void;

    beforeEach(() => {
      setNow(4_000);
      window.dispatchEvent(
        new PageTransitionEvent("pagehide", { persisted: true }),
      );
      leaveNextPlay = enterPlay(nextPlay);
      leaveNextPlay();
      setNow(6_000);
    });

    test("古いプレイの画面へ戻っても、別のプレイの値を変えないこと", () => {
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      );
      const presence = readPlayPresence(nextPlay);

      expect(presence?.current).toEqual({ place: "away", since: 4_000 });
    });
  });

  describe("数えた値を保存できない場合", () => {
    beforeEach(() => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("quota", "QuotaExceededError");
      });
    });

    test("古い値を残さないこと", () => {
      setVisibility("hidden");
      const presence = readPlayPresence(play);

      expect(presence).toBeNull();
    });
  });

  describe("始めたことがあるのに、数えた値を読めない場合", () => {
    function saveAttempt() {
      startPlayAttempt({
        ...play,
        start: { difficulty: "1", problemIdentity: {} },
        abandonment: null,
      });
    }
    function saveRecord() {
      appendPlayRecord({
        ...play,
        id: "record",
        completedAt: 5_000,
        payloadVersion: 1,
        payload: {},
      });
    }

    describe.each([
      ["試行が残っている", saveAttempt, null],
      ["試行が残り、値が壊れている", saveAttempt, "null"],
      ["試行は消え、完了記録だけがある", saveRecord, null],
    ])("%sプレイ", (_, saveEvidence, stored) => {
      beforeEach(() => {
        leaveScreen?.();
        window.sessionStorage.clear();
        if (stored !== null) {
          window.sessionStorage.setItem(
            "pa-zzle.play-presence.v1.test-game",
            stored,
          );
        }
        saveEvidence();
      });

      test("0 から数え直さないこと", () => {
        leaveScreen = enterPlay(play);
        const presence = readPlayPresence(play);

        expect(presence).toBeNull();
      });
    });
  });
});

describe("enterHowToPlay", () => {
  beforeEach(() => {
    setNow(3_000);
    leaveScreen?.();
    leaveScreen = enterHowToPlay(play.gameId);
  });

  test("プレイへ戻るまでの間を、遊び方を開いていた時間に数えること", () => {
    setNow(6_500);
    leaveScreen?.();
    leaveScreen = enterPlay(play);
    const times = measure(readPlayPresence(play), 9_000);

    expect(times).toEqual({ awayMs: 0, howToPlayMs: 3_500 });
  });

  describe("開いたまま画面を隠した場合", () => {
    beforeEach(() => {
      setNow(4_000);
      setVisibility("hidden");
    });

    test("隠れていた間を、離れていた時間にだけ数えること", () => {
      setNow(6_000);
      setVisibility("visible");
      const times = measure(readPlayPresence(play), 6_500);

      expect(times).toEqual({ awayMs: 2_000, howToPlayMs: 1_500 });
    });
  });
});
