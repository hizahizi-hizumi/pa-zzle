import { parseNumberPyramidBoard } from "@/games/number-pyramid/puzzle/board";
import {
  getNumberPyramidKeyCommand,
  moveNumberPyramidCellByKey,
} from "@/games/number-pyramid/ui/board/keyboard-input";

const clues = parseNumberPyramidBoard([".", ". .", "5 . ."]);
const plainKey = {
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
};

describe("moveNumberPyramidCellByKey", () => {
  const cases = [
    ["右の矢印", "ArrowRight", 0, 1],
    ["左の矢印", "ArrowLeft", 1, 0],
    ["上の矢印", "ArrowUp", 1, 4],
    ["下の矢印", "ArrowDown", 4, 1],
    ["右端での上の矢印", "ArrowUp", 2, 4],
    ["右端での右の矢印", "ArrowRight", 4, 4],
    ["いちばん上での上の矢印", "ArrowUp", 5, 5],
    ["まだ選んでいないときの矢印", "ArrowRight", null, 1],
    ["矢印でないキー", "4", 1, null],
  ] as const;

  test.each(cases)(
    "%sから、移る先のマスを決めること",
    (_, key, cellIndex, expected) => {
      const moved = moveNumberPyramidCellByKey(key, clues, cellIndex);

      expect(moved).toBe(expected);
    },
  );
});

describe("getNumberPyramidKeyCommand", () => {
  const cases = [
    ["数字", { key: "0" }, { type: "digit", digit: 0 }],
    ["消すキー", { key: "Delete" }, { type: "erase" }],
    ["大文字のメモのキー", { key: "M" }, { type: "toggle-memo" }],
    ["Command と Z", { key: "z", metaKey: true }, { type: "undo" }],
    ["Z だけ", { key: "z" }, null],
    ["Ctrl と数字", { key: "1", ctrlKey: true }, null],
    ["使わないキー", { key: "a" }, null],
  ] as const;

  test.each(cases)("%sから、操作を決めること", (_, pressed, expected) => {
    const command = getNumberPyramidKeyCommand({ ...plainKey, ...pressed });

    expect(command).toEqual(expected);
  });
});
