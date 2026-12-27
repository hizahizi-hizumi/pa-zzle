import {
  getSkyscrapersKeyCommand,
  moveSkyscrapersCellByKey,
} from "@/games/skyscrapers/ui/board/keyboard-input";

const size = 4;

describe("moveSkyscrapersCellByKey", () => {
  const cases = [
    ["右の矢印", "ArrowRight", 5, 6],
    ["左の矢印", "ArrowLeft", 5, 4],
    ["下の矢印", "ArrowDown", 5, 9],
    ["上の矢印", "ArrowUp", 5, 1],
    ["右端での右の矢印", "ArrowRight", 7, 7],
    ["上端での上の矢印", "ArrowUp", 2, 2],
    ["矢印でないキー", "4", 5, null],
  ] as const;

  test.each(cases)(
    "%s から移る先のマスを決めること",
    (_, key, cellIndex, expected) => {
      const moved = moveSkyscrapersCellByKey(key, size, cellIndex);

      expect(moved).toBe(expected);
    },
  );
});

describe("getSkyscrapersKeyCommand", () => {
  const cases = [
    ["いちばん高い数字", "4", { type: "height", height: 4 }],
    ["盤面の大きさより大きい数字", "5", null],
    ["消すキー", "Backspace", { type: "clear" }],
    ["大文字のメモのキー", "M", { type: "toggle-memo" }],
    ["使わないキー", "a", null],
  ] as const;

  test.each(cases)("%s から操作を決めること", (_, key, expected) => {
    const command = getSkyscrapersKeyCommand(key, size);

    expect(command).toEqual(expected);
  });
});
