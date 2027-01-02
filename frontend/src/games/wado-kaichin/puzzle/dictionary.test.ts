import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";

const dictionary = createWadoKaichinDictionary({
  words: ["日本記", "本日"],
  readings: ["にち日", "ほん本翻"],
});

describe("isWord", () => {
  test.each([
    ["並びに載っている", "日", "記", true],
    ["前後を入れ替えると載っている", "記", "日", false],
    ["1字目が載っていない", "翻", "本", false],
  ])("%s2字が熟語かを返すこと", (_, first, second, expected) => {
    const word = dictionary.isWord(first, second);

    expect(word).toBe(expected);
  });
});

describe("listKanjiByReading", () => {
  test.each([
    ["全部一致する", "ほん", ["本", "翻"]],
    ["途中までの", "ほ", []],
    ["載っていない", "ぬ", []],
  ])("%s読みの漢字を、載っている順に返すこと", (_, reading, expected) => {
    const kanji = dictionary.listKanjiByReading(reading);

    expect(kanji).toEqual(expected);
  });
});

describe("createWadoKaichinDictionary", () => {
  test("漢字の付いていない読みを拒むこと", () => {
    const act = () =>
      createWadoKaichinDictionary({ words: [], readings: ["にち"] });

    expect(act).toThrow(RangeError);
  });
});
