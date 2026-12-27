import {
  correctPlayTime,
  runPlayClock,
  settlePlayEnd,
} from "@/features/records/play-clock";

const startedAt = Date.UTC(2026, 11, 1);
const play = { gameId: "test-game", startedAt, pausedMs: 0 };

/** 端末の時計は、ページが開いてからの時間とは別に動かせる。 */
let deviceTime: number;
let pageTime: number;
let stopClock: () => void;

function pass(ms: number) {
  deviceTime += ms;
  pageTime += ms;
}

function reload(closedMs: number) {
  stopClock();
  pass(closedMs);
  pageTime = 0;
}

beforeEach(() => {
  deviceTime = startedAt;
  pageTime = 500;
  vi.spyOn(Date, "now").mockImplementation(() => deviceTime);
  vi.spyOn(performance, "now").mockImplementation(() => pageTime);
  stopClock = runPlayClock(play);
  pass(30_000);
});

afterEach(() => {
  stopClock();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("correctPlayTime", () => {
  describe("2つの時計が、わずかにずれている場合", () => {
    beforeEach(() => {
      pageTime -= 40;
    });

    test("端末の時計の時刻のままにすること", () => {
      const time = correctPlayTime(play, deviceTime);

      expect(time).toBe(startedAt + 30_000);
    });
  });

  describe("端末が眠って、戻らない時計だけが止まっていた場合", () => {
    beforeEach(() => {
      deviceTime += 3_600_000;
    });

    test("端末の時計の時刻のままにすること", () => {
      const time = correctPlayTime(play, deviceTime);

      expect(time).toBe(startedAt + 3_630_000);
    });
  });

  describe.each([
    { name: "遊んだ時間より大きく", backMs: 60_000 },
    { name: "遊んだ時間より小さく", backMs: 5_000 },
  ])("端末の時計が $name 戻った場合", ({ backMs }) => {
    beforeEach(() => {
      deviceTime -= backMs;
      pass(10_000);
    });

    test("遊んだ時間の分だけ進んだ時刻にすること", () => {
      const time = correctPlayTime(play, deviceTime);

      expect(time).toBe(startedAt + 40_000);
    });
  });

  describe("再読み込みをまたいだ場合", () => {
    beforeEach(() => {
      reload(2_000);
      stopClock = runPlayClock(play);
      pass(10_000);
    });

    test("ページが無かった間も数えること", () => {
      const time = correctPlayTime(play, deviceTime);

      expect(time).toBe(startedAt + 42_000);
    });
  });

  describe("ページが無い間に端末の時計が戻った場合", () => {
    beforeEach(() => {
      reload(2_000);
      deviceTime -= 3_600_000;
      stopClock = runPlayClock(play);
      pass(10_000);
    });

    test("それまでに遊んだ時間を失わないこと", () => {
      const time = correctPlayTime(play, deviceTime);

      expect(time).toBe(startedAt + 40_000);
    });
  });

  describe("端末の時計が戻った後に、時計を止めた時間がある場合", () => {
    beforeEach(() => {
      deviceTime -= 60_000;
      reload(20_000);
      stopClock = runPlayClock({ ...play, pausedMs: 20_000 });
      pass(10_000);
    });

    test("止めた時間を、遊んだ時間から差し引かないこと", () => {
      const time = correctPlayTime(play, deviceTime);

      expect(time).toBe(startedAt + 20_000 + 40_000);
    });
  });
});

describe("settlePlayEnd", () => {
  describe("端末の時計が戻った後にクリアし、演出の間に再読み込みした場合", () => {
    let clearedAt: number;

    beforeEach(() => {
      deviceTime -= 60_000;
      clearedAt = deviceTime;
      settlePlayEnd(play, clearedAt);
      pass(2_000);
      reload(1_000);
    });

    test("クリアしたときに決めた時刻を返すこと", () => {
      const endedAt = settlePlayEnd(play, clearedAt);

      expect(endedAt).toBe(startedAt + 30_000);
    });
  });
});
