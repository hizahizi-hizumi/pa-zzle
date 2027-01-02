import { readRomajiLetter } from "@/components/romaji-key-event";

describe("readRomajiLetter", () => {
  test.each([
    ["英字のキー", { key: "k", code: "KeyK" }, "k"],
    ["大文字で届いた英字のキー", { key: "K", code: "KeyK" }, "k"],
    ["のばす音のキー", { key: "-", code: "Minus" }, "-"],
    ["日本語入力がオンの英字のキー", { key: "Process", code: "KeyK" }, "k"],
    ["日本語入力がオンの「'」のキー", { key: "Process", code: "Quote" }, "'"],
    ["数字のキー", { key: "1", code: "Digit1" }, null],
    ["矢印のキー", { key: "ArrowDown", code: "ArrowDown" }, null],
  ])("%s から、ローマ字に使う字だけを読むこと", (_, init, expected) => {
    const letter = readRomajiLetter(new KeyboardEvent("keydown", init));

    expect(letter).toBe(expected);
  });
});
