import {
  getKotobaAteKanaForms,
  getNextKotobaAteKanaForm,
  isKotobaAteKana,
  isSmallKotobaAteKana,
  kotobaAteKanaList,
} from "@/games/kotoba-ate/puzzle/kana";

describe("kotobaAteKanaList", () => {
  test("清音・濁音・半濁音・小さい文字・のばす音を重なりなく持つこと", () => {
    const uniqueCount = new Set(kotobaAteKanaList).size;

    expect(uniqueCount).toBe(kotobaAteKanaList.length);
    expect(kotobaAteKanaList).toHaveLength(81);
  });
});

describe("isKotobaAteKana", () => {
  test.each([
    ["濁音", "が", true],
    ["小さい文字", "ょ", true],
    ["のばす音", "ー", true],
    ["入れられない文字", "ゔ", false],
    ["片仮名", "ア", false],
  ])("%s を見分けること", (_, kana, expected) => {
    const accepted = isKotobaAteKana(kana);

    expect(accepted).toBe(expected);
  });
});

describe("isSmallKotobaAteKana", () => {
  test("小さい文字だけを選ぶこと", () => {
    const smallKana = kotobaAteKanaList.filter(isSmallKotobaAteKana);

    expect(smallKana).toEqual([..."ぁぃぅぇぉっゃゅょ"]);
  });
});

describe("getNextKotobaAteKanaForm", () => {
  test.each([
    ["濁音と半濁音を持つ文字", "は", ["ば", "ぱ", "は"]],
    ["小さい文字を先に回る文字", "つ", ["っ", "づ", "つ"]],
    ["濁音だけを持つ文字", "か", ["が", "か", "が"]],
    ["小さい文字だけを持つ文字", "や", ["ゃ", "や", "ゃ"]],
    ["ほかの形が無い文字", "ん", ["ん", "ん", "ん"]],
  ])("%s を巡る順に変えること", (_, start, expected) => {
    const first = getNextKotobaAteKanaForm(start);
    const second = getNextKotobaAteKanaForm(first);
    const third = getNextKotobaAteKanaForm(second);

    expect([first, second, third]).toEqual(expected);
  });
});

describe("getKotobaAteKanaForms", () => {
  test("どの形からも、元の文字を先頭にした同じ組を返すこと", () => {
    const forms = ["は", "ば", "ぱ"].map(getKotobaAteKanaForms);

    expect(forms).toEqual([
      ["は", "ば", "ぱ"],
      ["は", "ば", "ぱ"],
      ["は", "ば", "ぱ"],
    ]);
  });
});
