import {
  getKanaForms,
  getNextKanaForm,
  isKana,
  isSmallKana,
  kanaList,
} from "@/games/kana";

describe("kanaList", () => {
  test("清音・濁音・半濁音・小さい文字・のばす音を重なりなく持つこと", () => {
    const uniqueCount = new Set(kanaList).size;

    expect(uniqueCount).toBe(kanaList.length);
    expect(kanaList).toHaveLength(81);
  });
});

describe("isKana", () => {
  test.each([
    ["濁音", "が", true],
    ["小さい文字", "ょ", true],
    ["のばす音", "ー", true],
    ["入れられない文字", "ゔ", false],
    ["片仮名", "ア", false],
  ])("%s を見分けること", (_, kana, expected) => {
    const accepted = isKana(kana);

    expect(accepted).toBe(expected);
  });
});

describe("isSmallKana", () => {
  test("小さい文字だけを選ぶこと", () => {
    const smallKana = kanaList.filter(isSmallKana);

    expect(smallKana).toEqual([..."ぁぃぅぇぉっゃゅょ"]);
  });
});

describe("getNextKanaForm", () => {
  test.each([
    ["濁音と半濁音を持つ文字", "は", ["ば", "ぱ", "は"]],
    ["小さい文字を先に回る文字", "つ", ["っ", "づ", "つ"]],
    ["濁音だけを持つ文字", "か", ["が", "か", "が"]],
    ["小さい文字だけを持つ文字", "や", ["ゃ", "や", "ゃ"]],
    ["ほかの形が無い文字", "ん", ["ん", "ん", "ん"]],
  ])("%s を巡る順に変えること", (_, start, expected) => {
    const first = getNextKanaForm(start);
    const second = getNextKanaForm(first);
    const third = getNextKanaForm(second);

    expect([first, second, third]).toEqual(expected);
  });
});

describe("getKanaForms", () => {
  test("どの形からも、元の文字を先頭にした同じ組を返すこと", () => {
    const forms = ["は", "ば", "ぱ"].map(getKanaForms);

    expect(forms).toEqual([
      ["は", "ば", "ぱ"],
      ["は", "ば", "ぱ"],
      ["は", "ば", "ぱ"],
    ]);
  });
});
