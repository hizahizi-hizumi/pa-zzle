import {
  type ErrorReport,
  type ErrorReportsRequest,
  readErrorReport,
} from "@pa-zzle/shared/error-reports/error-report-contract";
import {
  type ErrorReporter,
  startErrorReporter,
} from "@/features/error-reports/error-reporter";
import { announcePlayRecordSaveFailed } from "@/features/records/play-record-save-failed";
import type { BrowserStorage } from "@/lib/browser-storage";
import { createMemoryStorage } from "@/testing/browser-storage";

const sendWaitMs = 2_000;
const storedKeyPrefix = "pa-zzle.error-report.v1:";

function createError(position: number): TypeError {
  const error = new TypeError("board 530070000");
  error.stack = `run@${window.location.origin}/assets/index-B1.js:1:${position}`;
  return error;
}

function dispatchError(error: unknown) {
  window.dispatchEvent(new ErrorEvent("error", { error }));
}

function dispatchRejection(reason: unknown) {
  window.dispatchEvent(
    Object.assign(new Event("unhandledrejection"), { reason }),
  );
}

function createIphoneUserAgent(version: number): string {
  return `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version}.0 Mobile/15E148 Safari/604.1`;
}

describe("startErrorReporter", () => {
  const fetchStub = vi.fn<typeof fetch>();
  let storage: BrowserStorage;
  let reporter: ErrorReporter;

  function listStored(): ErrorReport[] {
    return Array.from({ length: storage.length }, (_, index) =>
      storage.key(index),
    ).flatMap((key) => {
      const report = key?.startsWith(storedKeyPrefix)
        ? readErrorReport(JSON.parse(storage.getItem(key) ?? ""))
        : null;
      return report ? [report] : [];
    });
  }

  function readRequest(callIndex: number): ErrorReportsRequest {
    return JSON.parse(String(fetchStub.mock.calls[callIndex]?.[1]?.body));
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubGlobal("fetch", fetchStub);
    fetchStub.mockImplementation(
      async () => new Response(null, { status: 204 }),
    );
    window.history.replaceState(
      null,
      "",
      "/puzzles/nanpure/play/0123456789?token=secret",
    );
    storage = createMemoryStorage();
    reporter = startErrorReporter(storage);
  });

  afterEach(() => {
    reporter.stop();
    window.history.replaceState(null, "", "/");
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchStub.mockReset();
  });

  test("不具合が無くても、開いたときに端末の種類を1回だけ送ること", async () => {
    await vi.advanceTimersByTimeAsync(sendWaitMs);
    window.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(sendWaitMs);
    const { client, reports } = readRequest(0);

    expect(fetchStub).toHaveBeenCalledTimes(1);
    expect(client.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(client.device.viewportWidth).toBe(window.innerWidth);
    expect(reports).toEqual([]);
  });

  test("例外を、文の中身と URL のクエリを除いて、起きた画面と一緒に送ること", async () => {
    dispatchError(createError(200));
    await vi.advanceTimersByTimeAsync(sendWaitMs);
    const body = String(fetchStub.mock.calls[0]?.[1]?.body);
    const { reports } = readRequest(0);

    expect(reports).toEqual([
      expect.objectContaining({
        kind: "error",
        name: "TypeError",
        message: null,
        codeLocations: ["/assets/index-B1.js:1:200"],
        screen: "play",
        gameId: "nanpure",
        problemId: "0123456789",
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      }),
    ]);
    expect(body).not.toMatch(/530070000|secret/);
    expect(listStored()).toEqual([]);
  });

  test("受け取りきれなかった Promise・画面・読み込み・記録の保存の失敗を見分けること", () => {
    dispatchRejection(createError(1));
    reporter.report("render", createError(2));
    window.dispatchEvent(
      Object.assign(new Event("vite:preloadError"), {
        payload: createError(3),
      }),
    );
    announcePlayRecordSaveFailed(createError(4));
    const kinds = listStored().map(({ kind }) => kind);

    expect(kinds).toEqual(["rejection", "render", "load", "storage"]);
  });

  describe("画面に画像がある場合", () => {
    let image: HTMLImageElement;

    beforeEach(() => {
      image = document.createElement("img");
      image.setAttribute("src", "/assets/board-B1.webp");
      document.body.append(image);
    });

    afterEach(() => {
      image.remove();
    });

    test("画像が読み込めなかったことを残すこと", () => {
      image.dispatchEvent(new Event("error"));
      const reports = listStored();

      expect(reports).toEqual([
        expect.objectContaining({
          kind: "load",
          message: "Failed to load <img>: /assets/board-B1.webp",
        }),
      ]);
    });
  });

  describe("前の不具合を送っている途中の場合", () => {
    let finishSending: () => void;

    beforeEach(async () => {
      fetchStub.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishSending = () => resolve(new Response(null, { status: 204 }));
          }),
      );
      dispatchError(createError(1));
      await vi.advanceTimersByTimeAsync(sendWaitMs);
    });

    test("送り終えた後に、途中で起きた分だけを送ること", async () => {
      dispatchError(createError(2));
      await vi.advanceTimersByTimeAsync(sendWaitMs);
      const sentWhileSending = fetchStub.mock.calls.length;
      finishSending();
      await vi.advanceTimersByTimeAsync(sendWaitMs);

      expect(sentWhileSending).toBe(1);
      expect(fetchStub).toHaveBeenCalledTimes(2);
      expect(readRequest(1).reports).toEqual([
        expect.objectContaining({
          codeLocations: ["/assets/index-B1.js:1:2"],
        }),
      ]);
      expect(listStored()).toEqual([]);
    });
  });

  describe("OS が上がる前の不具合が端末に残っている場合", () => {
    beforeEach(async () => {
      reporter.stop();
      const userAgent = vi.spyOn(navigator, "userAgent", "get");
      userAgent.mockReturnValue(createIphoneUserAgent(26));
      fetchStub.mockRejectedValue(new TypeError("Failed to fetch"));
      reporter = startErrorReporter(storage);
      dispatchError(createError(1));
      await vi.advanceTimersByTimeAsync(sendWaitMs);
      reporter.stop();
      fetchStub.mockReset();
      fetchStub.mockImplementation(
        async () => new Response(null, { status: 204 }),
      );
      userAgent.mockReturnValue(createIphoneUserAgent(27));
      reporter = startErrorReporter(storage);
    });

    test("起きたときの版を付けて送ること", async () => {
      await vi.advanceTimersByTimeAsync(sendWaitMs);
      const { client, reports } = readRequest(0);

      expect(client.device).toMatchObject({ os: "iOS", osVersion: "27" });
      expect(reports).toEqual([
        expect.objectContaining({ os: "iOS", osVersion: "26" }),
      ]);
    });
  });

  describe("OS の版を後から答えるブラウザの場合", () => {
    let answerVersion: (hints: { platformVersion: string }) => void;

    beforeEach(() => {
      reporter.stop();
      vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
        "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36",
      );
      Object.defineProperty(navigator, "userAgentData", {
        configurable: true,
        value: {
          getHighEntropyValues: () =>
            new Promise((resolve) => {
              answerVersion = resolve;
            }),
        },
      });
      // 答えを書き足した不具合が、送られずに端末に残るようにする。
      fetchStub.mockRejectedValue(new TypeError("Failed to fetch"));
      reporter = startErrorReporter(storage);
    });

    afterEach(() => {
      Reflect.deleteProperty(navigator, "userAgentData");
    });

    test("答えを待たずに不具合を残し、答えが来たら版を書き足すこと", async () => {
      dispatchError(createError(1));
      const before = listStored();
      answerVersion({ platformVersion: "16.0.0" });
      await vi.advanceTimersByTimeAsync(0);
      const after = listStored();

      expect(before).toHaveLength(1);
      expect(before[0]).toMatchObject({ os: "Android", osVersion: null });
      expect(after).toEqual([{ ...before[0], osVersion: "16" }]);
    });

    describe("最初の送信が答えを待っている場合", () => {
      beforeEach(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      test("その後に起きた不具合にも、版を付けて送ること", async () => {
        dispatchError(createError(1));
        answerVersion({ platformVersion: "16.0.0" });
        await vi.advanceTimersByTimeAsync(0);
        const { reports } = readRequest(0);

        expect(reports).toEqual([expect.objectContaining({ osVersion: "16" })]);
      });
    });
  });

  test("同じ不具合が続いても1件にすること", () => {
    dispatchError(createError(200));
    dispatchError(createError(200));
    reporter.report("render", createError(200));
    const reports = listStored();

    expect(reports).toHaveLength(1);
  });

  test("違う不具合が続いても、1回の起動で5件までにすること", () => {
    for (let position = 1; position <= 6; position += 1) {
      dispatchError(createError(position));
    }
    const reports = listStored();

    expect(reports).toHaveLength(5);
  });

  test.each([
    [
      "中身を読むと例外になる値",
      Object.defineProperty(new Error(), "stack", {
        get() {
          throw new Error("unreadable");
        },
      }),
    ],
    ["空の値", undefined],
  ])("%sを受けても、例外を漏らさないこと", (_name, thrown) => {
    const act = () => reporter.report("render", thrown);

    expect(act).not.toThrow();
  });

  describe.each([
    ["通信できない", () => Promise.reject(new TypeError("Failed to fetch"))],
    [
      "ログインが切れている",
      () => Promise.resolve(new Response("{}", { status: 401 })),
    ],
    [
      "API の代わりに画面が返る",
      () => Promise.resolve(new Response("<html></html>")),
    ],
  ])("%s場合", (_name, respond) => {
    beforeEach(() => {
      fetchStub.mockImplementation(respond);
    });

    test("不具合を増やさずに端末へ残し、通信が戻ったときに送り直すこと", async () => {
      dispatchError(createError(200));
      await vi.advanceTimersByTimeAsync(sendWaitMs);
      const kept = listStored();
      fetchStub.mockImplementation(
        async () => new Response(null, { status: 204 }),
      );
      window.dispatchEvent(new Event("online"));
      await vi.advanceTimersByTimeAsync(sendWaitMs);
      const rest = listStored();

      expect(kept).toHaveLength(1);
      expect(readRequest(1).reports).toEqual(kept);
      expect(rest).toEqual([]);
    });
  });

  describe("通信できないまま、つながったという知らせが続く場合", () => {
    beforeEach(() => {
      fetchStub.mockRejectedValue(new TypeError("Failed to fetch"));
    });

    test("1回の起動で送るのは10回までにすること", async () => {
      for (let count = 0; count < 12; count += 1) {
        window.dispatchEvent(new Event("online"));
        await vi.advanceTimersByTimeAsync(0);
      }

      expect(fetchStub).toHaveBeenCalledTimes(10);
    });
  });

  describe("この版の送り方が受け付けられない場合", () => {
    beforeEach(() => {
      fetchStub.mockImplementation(
        async () => new Response("{}", { status: 400 }),
      );
    });

    test("送り直さずに捨てること", async () => {
      dispatchError(createError(200));
      await vi.advanceTimersByTimeAsync(sendWaitMs);
      const rest = listStored();

      expect(rest).toEqual([]);
    });
  });
});
