import type { ClientDevice } from "@pa-zzle/shared/error-reports/error-report-contract";

/** Chromium 系だけにある、User-Agent の文字列の代わりの口。 */
type UserAgentData = {
  getHighEntropyValues: (
    hints: readonly string[],
  ) => Promise<{ platformVersion?: string }>;
};

type OsKind = Pick<ClientDevice, "os" | "osVersion">;

type BrowserKind = Pick<ClientDevice, "browser" | "browserVersion">;

type PlatformSource = {
  userAgent: string;
  maxTouchPoints: number;
  /** Chromium 系でなければ null。 */
  platformVersion: string | null;
};

const browserTokens = [
  ["LINE", /\bLine\/(\d+)/],
  ["Edge", /\bEdg(?:e|A|iOS)?\/(\d+)/],
  ["Samsung Internet", /\bSamsungBrowser\/(\d+)/],
  ["Opera", /\bOP(?:R|T|iOS)\/(\d+)/],
  ["Firefox", /\b(?:Firefox|FxiOS)\/(\d+)/],
  ["Chrome", /\b(?:Chrome|CriOS)\/(\d+)/],
  ["Safari", /\bVersion\/(\d+)\S* (?:Mobile\/\S+ )?Safari\//],
] as const;

function findBrowser(userAgent: string): BrowserKind {
  for (const [browser, pattern] of browserTokens) {
    const version = pattern.exec(userAgent)?.[1];
    if (version !== undefined) {
      return { browser, browserVersion: version };
    }
  }
  // ホーム画面から開いた iPhone・iPad では、Safari を指す語が付かない。
  return {
    browser: /\b(?:iPhone|iPad)\b/.test(userAgent) ? "Safari" : null,
    browserVersion: null,
  };
}

function findIosVersion(
  userAgent: string,
  { browser, browserVersion }: BrowserKind,
): string | null {
  if (browser === "Safari" && browserVersion !== null) {
    return browserVersion;
  }
  const version = /\bOS (\d+)_/.exec(userAgent)?.[1] ?? null;
  // iOS 26 から後の Safari は、User-Agent の iOS の版を 18 に固定している。
  return browser === "Safari" && version === "18" ? null : version;
}

function findOs(
  { userAgent, maxTouchPoints, platformVersion }: PlatformSource,
  browser: BrowserKind,
): OsKind {
  const hintedVersion = platformVersion?.split(".")[0] || null;
  if (/\biPhone\b/.test(userAgent)) {
    return { os: "iOS", osVersion: findIosVersion(userAgent, browser) };
  }
  if (/\biPad\b/.test(userAgent)) {
    return { os: "iPadOS", osVersion: findIosVersion(userAgent, browser) };
  }
  if (/\bMacintosh\b/.test(userAgent)) {
    // iPad の Safari は Mac を名乗る。Mac にはタッチの画面が無い。
    return maxTouchPoints > 1
      ? {
          os: "iPadOS",
          osVersion:
            browser.browser === "Safari" ? browser.browserVersion : null,
        }
      : { os: "macOS", osVersion: hintedVersion };
  }
  const androidVersion = /\bAndroid (\d+)/.exec(userAgent)?.[1];
  if (androidVersion !== undefined) {
    // Chromium 系は、User-Agent の Android の版を 10 に固定している。
    const isFixed = /\bAndroid 10; K\b/.test(userAgent);
    return {
      os: "Android",
      osVersion: hintedVersion ?? (isFixed ? null : androidVersion),
    };
  }
  if (/\bWindows NT\b/.test(userAgent)) {
    // Windows 11 は 13 以上を返す。
    const isWindows11 = Number(hintedVersion) >= 13;
    return {
      os: "Windows",
      osVersion: Number(hintedVersion) > 0 ? (isWindows11 ? "11" : "10") : null,
    };
  }
  if (/\bCrOS\b/.test(userAgent)) {
    return { os: "ChromeOS", osVersion: null };
  }
  return {
    os: /\bLinux\b/.test(userAgent) ? "Linux" : null,
    osVersion: null,
  };
}

export function describePlatform(source: PlatformSource): OsKind & BrowserKind {
  const browser = findBrowser(source.userAgent);
  return { ...findOs(source, browser), ...browser };
}

async function readPlatformVersion(): Promise<string | null> {
  const { userAgentData } = navigator as Navigator & {
    userAgentData?: UserAgentData;
  };
  try {
    const hints = await userAgentData?.getHighEntropyValues([
      "platformVersion",
    ]);
    return hints?.platformVersion ?? null;
  } catch {
    return null;
  }
}

export type ClientDeviceReader = {
  /** `versionRead` までは、Chromium 系の OS の版が分からない。 */
  describe: () => ClientDevice;
  versionRead: Promise<void>;
};

export function createClientDeviceReader(): ClientDeviceReader {
  let platformVersion: string | null = null;

  return {
    describe() {
      const { userAgent, maxTouchPoints } = navigator;
      return {
        ...describePlatform({ userAgent, maxTouchPoints, platformVersion }),
        viewportWidth: Math.round(window.innerWidth),
        viewportHeight: Math.round(window.innerHeight),
        devicePixelRatio: window.devicePixelRatio,
        touch: maxTouchPoints > 0,
        displayMode: window.matchMedia?.("(display-mode: standalone)").matches
          ? "standalone"
          : "browser",
      };
    },
    versionRead: readPlatformVersion().then((version) => {
      platformVersion = version;
    }),
  };
}
