import { formatPoolJson } from "./pool-json";

describe("formatPoolJson", () => {
  const levels = {
    1: [
      ["a", 1],
      ["b", 2],
    ],
    2: [["c", 3]],
    3: [],
    4: [],
    5: [],
  };

  test("JSON として読み戻せること", () => {
    const text = formatPoolJson({ generatorVersion: "v1" }, levels);

    expect(JSON.parse(text)).toEqual({ generatorVersion: "v1", levels });
  });

  test("見出しの項目と問題を1行ずつ書くこと", () => {
    const text = formatPoolJson({ generatorVersion: "v1" }, levels);

    expect(text.split("\n").slice(0, 7)).toEqual([
      "{",
      '  "generatorVersion": "v1",',
      '  "levels": {',
      '    "1": [',
      '      ["a",1],',
      '      ["b",2]',
      "    ],",
    ]);
  });
});
