import { describePlatform } from "@/features/error-reports/client-device";

const webKit = "AppleWebKit/605.1.15 (KHTML, like Gecko)";
const chromium = "AppleWebKit/537.36 (KHTML, like Gecko)";

describe("describePlatform", () => {
  test.each([
    [
      "iPhone の Safari。User-Agent の iOS の版は 18 のまま変わらない",
      `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ${webKit} Version/26.2 Mobile/15E148 Safari/604.1`,
      5,
      null,
      ["iOS", "26", "Safari", "26"],
    ],
    [
      "ホーム画面から開いた iPhone。新しい iOS では版が分からない",
      `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ${webKit} Mobile/15E148`,
      5,
      null,
      ["iOS", null, "Safari", null],
    ],
    [
      "ホーム画面から開いた、古い iOS の iPhone",
      `Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) ${webKit} Mobile/15E148`,
      5,
      null,
      ["iOS", "17", "Safari", null],
    ],
    [
      "iPhone の Chrome",
      `Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) ${webKit} CriOS/143.0.7499.10 Mobile/15E148 Safari/604.1`,
      5,
      null,
      ["iOS", "26", "Chrome", "143"],
    ],
    [
      "iPhone の LINE の中",
      `Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) ${webKit} Mobile/15E148 Safari Line/15.1.0`,
      5,
      null,
      ["iOS", "17", "LINE", "15"],
    ],
    [
      "Mac を名乗る iPad",
      `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${webKit} Version/26.1 Safari/605.1.15`,
      5,
      null,
      ["iPadOS", "26", "Safari", "26"],
    ],
    [
      "Mac の Safari。macOS の版は分からない",
      `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${webKit} Version/26.1 Safari/605.1.15`,
      0,
      null,
      ["macOS", null, "Safari", "26"],
    ],
    [
      "Android の Chrome",
      `Mozilla/5.0 (Linux; Android 10; K) ${chromium} Chrome/143.0.0.0 Mobile Safari/537.36`,
      5,
      "16.0.0",
      ["Android", "16", "Chrome", "143"],
    ],
    [
      "版を教えない Android の Chrome",
      `Mozilla/5.0 (Linux; Android 10; K) ${chromium} Chrome/143.0.0.0 Mobile Safari/537.36`,
      5,
      null,
      ["Android", null, "Chrome", "143"],
    ],
    [
      "Android の Samsung Internet",
      `Mozilla/5.0 (Linux; Android 10; K) ${chromium} SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36`,
      5,
      "15.0.0",
      ["Android", "15", "Samsung Internet", "29"],
    ],
    [
      "Android の Firefox",
      "Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0",
      5,
      null,
      ["Android", "15", "Firefox", "146"],
    ],
    [
      "Windows 11 の Edge",
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chromium} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`,
      0,
      "15.0.0",
      ["Windows", "11", "Edge", "143"],
    ],
    [
      "Windows 10 の Chrome",
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${chromium} Chrome/143.0.0.0 Safari/537.36`,
      0,
      "10.0.0",
      ["Windows", "10", "Chrome", "143"],
    ],
    ["知らないブラウザ", "Unknown/1.0", 0, null, [null, null, null, null]],
  ])(
    "%s を見分けること",
    (_name, userAgent, maxTouchPoints, platformVersion, expected) => {
      const { os, osVersion, browser, browserVersion } = describePlatform({
        userAgent,
        maxTouchPoints,
        platformVersion,
      });

      expect([os, osVersion, browser, browserVersion]).toEqual(expected);
    },
  );
});
