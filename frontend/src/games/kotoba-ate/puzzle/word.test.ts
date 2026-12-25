import { isKotobaAteWord } from "@/games/kotoba-ate/puzzle/word";

describe("isKotobaAteWord", () => {
  test.each([
    ["いちばん短い言葉", "ん".repeat(4), true],
    ["いちばん長い言葉", "ん".repeat(7), true],
    ["短すぎる言葉", "ん".repeat(3), false],
    ["長すぎる言葉", "ん".repeat(8), false],
    ["入れられない文字の言葉", "ゔ".repeat(4), false],
    ["文字列でない値", null, false],
  ])("%s を見分けること", (_, value, expected) => {
    const accepted = isKotobaAteWord(value);

    expect(accepted).toBe(expected);
  });
});
