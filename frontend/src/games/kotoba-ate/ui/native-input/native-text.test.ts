import { readNativeText } from "@/games/kotoba-ate/ui/native-input/native-text";

describe("readNativeText", () => {
  test.each([
    ["変換の途中のひらがな", "かみな", true, { kana: "かみな", pending: "" }],
    ["カタカナの候補", "カミナリー", true, { kana: "かみなりー", pending: "" }],
    ["半角カタカナ", "ｶﾞﾝ", false, { kana: "がん", pending: "" }],
    ["変換の途中の打ちかけの英字", "かｋ", true, { kana: "か", pending: "k" }],
    [
      "英字のキーボードで打ったローマ字",
      "kamin",
      false,
      { kana: "かみ", pending: "n" },
    ],
    ["漢字の候補", "神なり", true, null],
    ["絵文字の候補", "⚡", true, null],
    ["数字", "か1", false, null],
  ])("%sを読むこと", (_, text, composing, expected) => {
    const reading = readNativeText(text, composing);

    expect(reading).toEqual(expected);
  });
});
