import { kotobaAteKanaList } from "@/games/kotoba-ate/puzzle/kana";
import {
  finishKotobaAteRomaji,
  readKotobaAteRomaji,
} from "@/games/kotoba-ate/puzzle/romaji";

function typeRomaji(keys: string): string {
  const typed = [...keys].reduce(
    ({ kana, pending }, letter) => {
      const reading = readKotobaAteRomaji(pending, letter);
      return { kana: kana + reading.kana, pending: reading.pending };
    },
    { kana: "", pending: "" },
  );
  return typed.kana + finishKotobaAteRomaji(typed.pending);
}

describe("readKotobaAteRomaji", () => {
  test.each([
    ["拗音", "syuukan", "しゅうかん"],
    ["もう一方のつづり", "shuukan", "しゅうかん"],
    ["つまる音", "gakkou", "がっこう"],
    ["子音の前の「ん」", "honbako", "ほんばこ"],
    ["2回打つ「ん」", "konnna", "こんな"],
    ["のばす音", "cha-han", "ちゃーはん"],
    ["外来語の音", "fo-ku", "ふぉーく"],
    ["つづりに無い組み合わせ", "kba", "ば"],
  ])("%s を1打ずつ読むこと", (_, keys, expected) => {
    const kana = typeRomaji(keys);

    expect(kana).toBe(expected);
  });

  test("まだ決まらない英字を打ちかけとして残すこと", () => {
    const reading = readKotobaAteRomaji("k", "y");

    expect(reading).toEqual({ kana: "", pending: "ky" });
  });

  test("入れられる文字のすべてに、打てるつづりがあること", () => {
    const heads = [
      ..."kstnhmyrwgzdbpxlfj",
      "",
      "ch",
      "sh",
      "ts",
      "xy",
      "xt",
      "x",
      "n",
      "-",
    ];
    const typed = new Set(
      heads.flatMap((head) =>
        ["a", "i", "u", "e", "o", "n", ""].map((tail) =>
          typeRomaji(head + tail),
        ),
      ),
    );

    expect(kotobaAteKanaList.filter((kana) => !typed.has(kana))).toEqual([]);
  });
});

describe("finishKotobaAteRomaji", () => {
  test.each([
    ["n", "ん"],
    ["ky", ""],
    ["", ""],
  ])("打ちかけの「%s」を「%s」に決めること", (pending, expected) => {
    const kana = finishKotobaAteRomaji(pending);

    expect(kana).toBe(expected);
  });
});
