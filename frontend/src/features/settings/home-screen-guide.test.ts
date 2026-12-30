import {
  _private,
  homeScreenGuide,
} from "@/features/settings/home-screen-guide";

const iphoneUserAgent =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1";

function stubDisplayMode(displayMode: "browser" | "standalone") {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === `(display-mode: ${displayMode})`,
  }));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  _private.resetCache();
});

describe("findPhonePlatform", () => {
  test.each([
    ["iPhone", iphoneUserAgent, "iphone"],
    [
      "Android のスマートフォン",
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36",
      "android",
    ],
    [
      "Android のタブレット",
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
      null,
    ],
    [
      "PC",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
      null,
    ],
  ])("%s を見分けること", (_name, userAgent, expected) => {
    const platform = _private.findPhonePlatform(userAgent);

    expect(platform).toBe(expected);
  });
});

describe("homeScreenGuide", () => {
  const seenStorageKey = "pa-zzle.home-screen-guide-seen.v1";

  beforeEach(() => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(iphoneUserAgent);
  });

  describe("スマートフォンのブラウザで開いている場合", () => {
    beforeEach(() => {
      stubDisplayMode("browser");
    });

    test("手順を出す端末を返すこと", () => {
      const platform = homeScreenGuide.getPlatform();

      expect(platform).toBe("iphone");
    });

    test("手順をまだ見ていないとすること", () => {
      const isUnseen = homeScreenGuide.isUnseen();

      expect(isUnseen).toBe(true);
    });

    test("手順を見たことを、開き直した後も覚えていること", () => {
      homeScreenGuide.markSeen();
      _private.resetCache();
      const isUnseen = homeScreenGuide.isUnseen();

      expect(isUnseen).toBe(false);
    });
  });

  describe("一度まだ見ていないと答えた後に、ほかのタブで手順を開いた場合", () => {
    beforeEach(() => {
      stubDisplayMode("browser");
      homeScreenGuide.isUnseen();
      window.localStorage.setItem(seenStorageKey, "true");
    });

    describe("購読していない場合", () => {
      test("手順を見たことにすること", () => {
        const isUnseen = homeScreenGuide.isUnseen();

        expect(isUnseen).toBe(false);
      });
    });

    describe("購読している場合", () => {
      let onChange: () => void;
      let unsubscribe: () => void;

      beforeEach(() => {
        onChange = vi.fn();
        unsubscribe = homeScreenGuide.subscribe(onChange);
      });

      afterEach(() => {
        unsubscribe();
      });

      test("変わったことを知らせること", () => {
        window.dispatchEvent(
          new StorageEvent("storage", { key: seenStorageKey }),
        );

        expect(onChange).toHaveBeenCalledOnce();
      });
    });
  });

  describe("ホーム画面のアイコンから開いている場合", () => {
    beforeEach(() => {
      stubDisplayMode("standalone");
    });

    test("手順を出さず、まだ見ていないともしないこと", () => {
      const platform = homeScreenGuide.getPlatform();
      const isUnseen = homeScreenGuide.isUnseen();

      expect([platform, isUnseen]).toEqual([null, false]);
    });
  });
});
