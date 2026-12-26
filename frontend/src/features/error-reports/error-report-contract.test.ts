import {
  type ErrorReport,
  type ReportingClient,
  readErrorReport,
  readReportingClient,
} from "@/features/error-reports/error-report-contract";

const report: ErrorReport = {
  id: "11111111-2222-4333-8444-555555555555",
  occurredAt: Date.UTC(2026, 11, 1),
  appRevision: "0123456789abcdef0123456789abcdef01234567",
  kind: "render",
  name: "TypeError",
  message: "Cannot read properties of undefined (reading 'cells')",
  codeLocations: ["/assets/index-B1.js:1:200"],
  screen: "play",
  gameId: "nanpure",
  problemId: "0123456789",
  os: "iOS",
  osVersion: "18",
  browser: "Safari",
  browserVersion: "18",
  viewportWidth: 659,
  viewportHeight: 393,
  devicePixelRatio: 2,
  touch: true,
  displayMode: "browser",
};

describe("readErrorReport", () => {
  test("決めた形の報告は、そのまま読むこと", () => {
    const read = readErrorReport(report);

    expect(read).toEqual(report);
  });

  test("決めた項目のほかは落とすこと", () => {
    const read = readErrorReport({
      ...report,
      url: "https://app.example.com/?token=secret",
      board: [5, 3, 0],
      email: "player@example.com",
    });

    expect(read).toEqual(report);
  });

  test.each([
    ["appRevision", "player@example.com"],
    ["name", "player@example.com"],
    ["message", "Unknown board: 530070000"],
    ["screen", "/puzzles/nanpure/play/0123456789?token=secret"],
    ["gameId", "player@example.com"],
    ["problemId", "530070000600195000"],
    ["os", "Mozilla/5.0"],
    ["browserVersion", "18.7.1"],
    ["viewportWidth", "659"],
  ])("決めた形でない %s は、報告を捨てずに null にすること", (item, value) => {
    const read = readErrorReport({ ...report, [item]: value });

    expect(read).toEqual({ ...report, [item]: null });
  });

  test("スクリプトの中の位置でない行を落とすこと", () => {
    const read = readErrorReport({
      ...report,
      codeLocations: ["player@example.com", ...report.codeLocations],
    });

    expect(read).toEqual(report);
  });

  test.each([
    ["ID の無い報告", { ...report, id: undefined }],
    ["時刻の無い報告", { ...report, occurredAt: undefined }],
    ["知らない種類の報告", { ...report, kind: "input" }],
    ["報告でない値", "player@example.com"],
  ])("%sは読まないこと", (_name, value) => {
    const read = readErrorReport(value);

    expect(read).toBeNull();
  });
});

describe("readReportingClient", () => {
  const client: ReportingClient = {
    id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    appRevision: "0123456789abcdef0123456789abcdef01234567",
    device: {
      os: "iOS",
      osVersion: "26",
      browser: "Safari",
      browserVersion: "26",
      viewportWidth: 393,
      viewportHeight: 659,
      devicePixelRatio: 3,
      touch: true,
      displayMode: "standalone",
    },
  };
  const unknownDevice = {
    os: null,
    osVersion: null,
    browser: null,
    browserVersion: null,
    viewportWidth: null,
    viewportHeight: null,
    devicePixelRatio: null,
    touch: null,
    displayMode: null,
  };

  test("決めた形の端末は、そのまま読むこと", () => {
    const read = readReportingClient(client);

    expect(read).toEqual(client);
  });

  test("決めた項目と形のほかは落とすこと", () => {
    const read = readReportingClient({
      id: "player@example.com",
      appRevision: "Mozilla/5.0",
      device: {
        userAgent: "Mozilla/5.0",
        os: "Mozilla/5.0",
        osVersion: "26.1.2",
        browser: "Mozilla/5.0",
        browserVersion: "Mozilla/5.0",
        viewportWidth: -1,
        viewportHeight: "659",
        devicePixelRatio: 0,
        touch: "yes",
        displayMode: "Mozilla/5.0",
      },
    });

    expect(read).toEqual({
      id: null,
      appRevision: null,
      device: unknownDevice,
    });
  });
});
