import {
  isKotobaAteWord,
  KOTOBA_ATE_WORD_LENGTH,
} from "@/games/kotoba-ate/puzzle/word";

describe("isKotobaAteWord", () => {
  test.each([
    ["決まった文字数の言葉", "ん".repeat(KOTOBA_ATE_WORD_LENGTH), true],
    ["1文字足りない言葉", "ん".repeat(KOTOBA_ATE_WORD_LENGTH - 1), false],
    ["1文字多い言葉", "ん".repeat(KOTOBA_ATE_WORD_LENGTH + 1), false],
    ["入れられない文字の言葉", "ゔ".repeat(KOTOBA_ATE_WORD_LENGTH), false],
    ["文字列でない値", null, false],
  ])("%s を見分けること", (_, value, expected) => {
    const accepted = isKotobaAteWord(value);

    expect(accepted).toBe(expected);
  });
});
