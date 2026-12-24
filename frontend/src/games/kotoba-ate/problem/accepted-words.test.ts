import {
  decodeKotobaAteAcceptedWords,
  encodeKotobaAteAcceptedWords,
} from "@/games/kotoba-ate/problem/accepted-words";
import { kotobaAteKanaList } from "@/games/kotoba-ate/puzzle/kana";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";

const words = kotobaAteKanaList.map((kana) =>
  kana.repeat(KOTOBA_ATE_WORD_LENGTH),
);
const encoded = encodeKotobaAteAcceptedWords(words);

describe("encodeKotobaAteAcceptedWords", () => {
  test("1字を1バイトの印字文字にすること", () => {
    const text = encodeKotobaAteAcceptedWords(words);

    expect(text).toMatch(/^[!-~]+$/);
    expect(text).toHaveLength(words.length * KOTOBA_ATE_WORD_LENGTH);
  });

  test("入れられない文字を含む言葉を拒むこと", () => {
    const act = () =>
      encodeKotobaAteAcceptedWords(["ゔ".repeat(KOTOBA_ATE_WORD_LENGTH)]);

    expect(act).toThrow(RangeError);
  });
});

describe("decodeKotobaAteAcceptedWords", () => {
  test("書き出したデータから同じ言葉を読み戻すこと", () => {
    const decoded = decodeKotobaAteAcceptedWords(
      encoded,
      KOTOBA_ATE_WORD_LENGTH,
    );

    expect(decoded).toEqual(new Set(words));
  });

  test.each([
    ["途中で切れたデータ", encoded.slice(0, -1)],
    ["空のデータ", ""],
    ["ページの HTML", "<!doctype html>\n".repeat(KOTOBA_ATE_WORD_LENGTH)],
  ])("%s を拒むこと", (_, text) => {
    const act = () =>
      decodeKotobaAteAcceptedWords(text, KOTOBA_ATE_WORD_LENGTH);

    expect(act).toThrow(RangeError);
  });
});
