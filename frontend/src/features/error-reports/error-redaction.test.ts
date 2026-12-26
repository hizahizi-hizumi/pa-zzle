import {
  redactErrorMessage,
  selectCodeLocations,
} from "@/features/error-reports/error-redaction";

describe("redactErrorMessage", () => {
  test.each([
    [
      "読んだ項目の名前",
      "Cannot read properties of undefined (reading 'startedAt')",
      "Cannot read properties of undefined (reading 'startedAt')",
    ],
    [
      "Safari の、コードの式",
      "undefined is not an object (evaluating 'e.board.cells')",
      "undefined is not an object (evaluating 'e.board.cells')",
    ],
    [
      "関数でない式",
      "e.at is not a function. (In 'e.at(3)', 'e.at' is undefined)",
      "e.at is not a function",
    ],
    [
      "React の番号",
      "Minified React error #310; visit https://react.dev/errors/310?args[]=board for the full message",
      "Minified React error #310",
    ],
    [
      "読み込めなかったファイル",
      "Failed to fetch dynamically imported module: https://app.example.com/assets/scene-B1.js",
      "Failed to fetch dynamically imported module: /assets/scene-B1.js",
    ],
    ["応答の番号", "HTTP 404", "HTTP 404"],
  ])("決まった文は、%sまで残すこと", (_name, message, expected) => {
    const redacted = redactErrorMessage(message);

    expect(redacted).toBe(expected);
  });

  test.each([
    [
      "保存に使ったキー",
      "Failed to execute 'setItem' on 'Storage': Setting the value of 'pa-zzle.play-records.v1:nanpure-530070000' exceeded the quota.",
      "Failed to execute 'setItem' on 'Storage'",
    ],
    [
      "読めなかった JSON の中身",
      `Unexpected token 'x', "[5,3,0,0,7x" is not valid JSON`,
      "Unexpected token",
    ],
    [
      "マスの番号",
      "Cannot read properties of undefined (reading '40')",
      "Cannot read properties of undefined",
    ],
    [
      "文字を割り当てた記号",
      "Cannot read properties of undefined (reading 'S')",
      "Cannot read properties of undefined",
    ],
  ])("決まった文に続く%sを落とすこと", (_name, message, expected) => {
    const redacted = redactErrorMessage(message);

    expect(redacted).toBe(expected);
  });

  test.each([
    [
      "盤面を含む文",
      "盤面の SFEN として読めません: 4k4/9/4G4/9/9/9/9/9/9 b 2r2b3g4s4n4l18p 1",
    ],
    ["問題を含む文", "Invalid Fukumenzan pool entry: SEND+MORE=MONEY"],
    ["入力した文字を含む文", "Fukumenzan tutorial has no letter S"],
    ["メールアドレスを含む文", "player@example.com is not allowed"],
    ["番号の後に続きのある文", "HTTP 404 player@example.com"],
    ["URL を含む文", "Failed at https://app.example.com/?token=secret"],
    ["空の文", ""],
  ])("%sは、丸ごと落とすこと", (_name, message) => {
    const redacted = redactErrorMessage(message);

    expect(redacted).toBeNull();
  });

  test("落とした後の文をもう一度通しても変えないこと", () => {
    const once = redactErrorMessage(
      "Failed to fetch dynamically imported module: https://app.example.com/assets/scene-B1.js",
    );
    const twice = redactErrorMessage(once ?? "");

    expect(twice).toBe(once);
  });
});

describe("selectCodeLocations", () => {
  test("配信したスクリプトの中の位置だけを、並びを保って残すこと", () => {
    const selected = selectCodeLocations([
      "/assets/index-B1.js:1:200",
      "/puzzles/nanpure/play/0123456789:1:1",
      "at solve (/assets/index-B1.js:1:300)",
      "/assets/scene-C2.js:2:10",
      12,
    ]);

    expect(selected).toEqual([
      "/assets/index-B1.js:1:200",
      "/assets/scene-C2.js:2:10",
    ]);
  });

  test("投げた場所から数えて20か所までにすること", () => {
    const selected = selectCodeLocations(
      Array.from({ length: 21 }, (_, line) => `/assets/index.js:${line}:1`),
    );

    expect(selected).toHaveLength(20);
    expect(selected[0]).toBe("/assets/index.js:0:1");
  });
});
