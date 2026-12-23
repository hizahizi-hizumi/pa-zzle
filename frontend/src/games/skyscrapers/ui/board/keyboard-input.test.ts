import { getSkyscrapersKeyCommand } from "@/games/skyscrapers/ui/board/keyboard-input";

const size = 4;

describe("getSkyscrapersKeyCommand", () => {
  const cases = [
    [
      "選んでいないときの矢印",
      "ArrowRight",
      null,
      { type: "select", cellIndex: 0 },
    ],
    ["右の矢印", "ArrowRight", 5, { type: "select", cellIndex: 6 }],
    ["下の矢印", "ArrowDown", 5, { type: "select", cellIndex: 9 }],
    ["右端での右の矢印", "ArrowRight", 7, { type: "select", cellIndex: 7 }],
    ["上端での上の矢印", "ArrowUp", 2, { type: "select", cellIndex: 2 }],
    ["いちばん高い数字", "4", 5, { type: "height", height: 4 }],
    ["盤面の大きさより大きい数字", "5", 5, null],
    ["消すキー", "Backspace", 5, { type: "clear" }],
    ["大文字のメモのキー", "M", 5, { type: "toggle-memo" }],
    ["使わないキー", "a", 5, null],
  ] as const;

  test.each(cases)(
    "%s から操作を決めること",
    (_, key, selectedCellIndex, expected) => {
      const command = getSkyscrapersKeyCommand(key, size, selectedCellIndex);

      expect(command).toEqual(expected);
    },
  );
});
