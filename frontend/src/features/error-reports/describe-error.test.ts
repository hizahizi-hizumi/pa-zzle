import {
  describeErrorEvent,
  describeFailedResource,
  describeThrown,
} from "@/features/error-reports/describe-error";

const { origin } = window.location;

function createError(stackLines: readonly string[], message = "failed") {
  const error = new TypeError(message);
  error.stack = stackLines.join("\n");
  return error;
}

describe("describeThrown", () => {
  test.each([
    [
      "Chromium",
      [
        "TypeError: board 530070000",
        `    at solve530070000 (${origin}/assets/index-B1.js:1:200)`,
        `    at async ${origin}/assets/index-B1.js?v=secret:1:300`,
        "    at Array.map (<anonymous>)",
      ],
    ],
    [
      "Safari",
      [
        `solve530070000@${origin}/assets/index-B1.js:1:200`,
        "map@[native code]",
        `@${origin}/assets/index-B1.js?v=secret:1:300`,
      ],
    ],
  ])(
    "%s のスタックから、文と関数の名前と URL のクエリを除いた位置だけを取り出すこと",
    (_browser, stackLines) => {
      const description = describeThrown(createError(stackLines));

      expect(description).toEqual({
        name: "TypeError",
        message: null,
        codeLocations: [
          "/assets/index-B1.js:1:200",
          "/assets/index-B1.js:1:300",
        ],
      });
    },
  );

  describe("スタックに URL の入った文しか無い場合", () => {
    const message = `Failed to fetch dynamically imported module: ${origin}/assets/scene-B1.js`;
    const error = createError([`TypeError: ${message}`], message);

    test("アプリの外の例外とみなさないこと", () => {
      const description = describeThrown(error);

      expect(description).toEqual({
        name: "TypeError",
        message:
          "Failed to fetch dynamically imported module: /assets/scene-B1.js",
        codeLocations: [],
      });
    });
  });

  test.each([
    [
      "Chromium の拡張機能",
      "    at run (chrome-extension://abcdef/content.js:1:2)",
    ],
    ["Safari の拡張機能", "run@webkit-masked-url://hidden/:12:34"],
    ["その場で作られたスクリプト", "    at run (<anonymous>:1:2)"],
    ["ページに書き込まれたスクリプト", `    at ${origin}/puzzles/nanpure:1:2`],
  ])("%sだけで起きた例外は報告しないこと", (_name, stackLine) => {
    const description = describeThrown(createError([stackLine]));

    expect(description).toBeNull();
  });

  test("Error でない値は、中身を残さないこと", () => {
    const description = describeThrown({ board: [5, 3, 0] });

    expect(description).toEqual({
      name: null,
      message: null,
      codeLocations: [],
    });
  });
});

describe("describeErrorEvent", () => {
  test("例外があれば、その例外を読むこと", () => {
    const description = describeErrorEvent(
      new ErrorEvent("error", {
        error: createError([`run@${origin}/assets/index-B1.js:1:200`]),
      }),
    );

    expect(description?.name).toBe("TypeError");
  });

  test("例外の無い通知は、起きた場所がアプリのスクリプトなら報告すること", () => {
    const description = describeErrorEvent(
      new ErrorEvent("error", {
        message: "Script failed",
        filename: `${origin}/assets/index-B1.js`,
        lineno: 1,
        colno: 200,
      }),
    );

    expect(description).toEqual({
      name: null,
      message: null,
      codeLocations: ["/assets/index-B1.js:1:200"],
    });
  });

  test.each([
    ["ほかのサイトのスクリプト", ""],
    ["ページそのもの", `${origin}/puzzles/nanpure`],
  ])("例外の無い%sからの通知は報告しないこと", (_name, filename) => {
    const description = describeErrorEvent(
      new ErrorEvent("error", { message: "Script error.", filename }),
    );

    expect(description).toBeNull();
  });
});

describe("describeFailedResource", () => {
  function createImage(src: string): HTMLImageElement {
    const image = document.createElement("img");
    image.setAttribute("src", src);
    return image;
  }

  test("アプリのファイルは、要素とパスを残すこと", () => {
    const description = describeFailedResource(
      createImage("/assets/board-B1.webp?v=secret"),
    );

    expect(description).toEqual({
      name: null,
      message: "Failed to load <img>: /assets/board-B1.webp",
      codeLocations: [],
    });
  });

  test.each([
    ["ほかのサイト", "https://example.com/assets/board-B1.webp"],
    ["埋め込んだ画像", "data:image/svg+xml,<svg>530070000</svg>"],
    ["アプリのファイルの置き場所の外", "/530070000.webp"],
  ])("%sの読み込みの失敗は報告しないこと", (_name, src) => {
    const description = describeFailedResource(createImage(src));

    expect(description).toBeNull();
  });
});
