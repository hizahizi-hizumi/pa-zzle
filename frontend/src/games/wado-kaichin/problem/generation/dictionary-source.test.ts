import {
  buildWadoKaichinDictionaryFile,
  parseWadoKaichinAcceptedWords,
  parseWadoKaichinKanjiReadings,
} from "@/games/wado-kaichin/problem/generation/dictionary-source";

describe("parseWadoKaichinAcceptedWords", () => {
  test("熟語を並びのまま読むこと", () => {
    const words = parseWadoKaichinAcceptedWords("人生\n人間\n学生\n");

    expect(words).toEqual(["人生", "人間", "学生"]);
  });

  test.each([
    ["3字の言葉がある", "人生\n人生観\n"],
    ["1字の言葉がある", "人\n"],
    ["同じ字を重ねた言葉がある", "人人\n"],
    ["順に並んでいない", "学生\n人生\n"],
    ["同じ言葉が2つある", "人生\n人生\n"],
  ])("%s一覧を拒むこと", (_, text) => {
    const act = () => parseWadoKaichinAcceptedWords(text);

    expect(act).toThrow(RangeError);
  });
});

describe("parseWadoKaichinKanjiReadings", () => {
  test("1字での読みと送りがな付きの読みをまとめること", () => {
    const readings = parseWadoKaichinKanjiReadings(
      "生\t1\tせい・なま\tいきる\n願\t4\t\tねがう\n",
    );

    expect(readings).toEqual([
      { kanji: "生", readings: ["せい", "なま", "いきる"] },
      { kanji: "願", readings: ["ねがう"] },
    ]);
  });

  test.each([
    ["読みの無い漢字がある", "生\t1\t\t\n"],
    ["打てない字を含む読みがある", "生\t1\tセイ\t\n"],
    ["学年順に並んでいない", "願\t4\tがん\t\n生\t1\tせい\t\n"],
  ])("%s一覧を拒むこと", (_, text) => {
    const act = () => parseWadoKaichinKanjiReadings(text);

    expect(act).toThrow(RangeError);
  });
});

describe("buildWadoKaichinDictionaryFile", () => {
  test("1字目ごとの続く漢字と、読みごとの漢字を、渡した順にまとめること", () => {
    const file = buildWadoKaichinDictionaryFile(
      ["人生", "人間", "学生"],
      [
        { kanji: "生", readings: ["せい", "なま"] },
        { kanji: "正", readings: ["せい"] },
      ],
    );

    expect(file).toEqual({
      words: ["人生間", "学生"],
      readings: ["せい生正", "なま生"],
    });
  });
});
