import { findKotobaAteLevel } from "@/games/kotoba-ate/difficulty";

describe("findKotobaAteLevel", () => {
  test.each([
    ["4文字の頭", 4, 0, "1"],
    ["4文字の途中", 4, 2, "2"],
    ["4文字の終わり", 4, 3, null],
    ["5文字の頭", 5, 0, null],
    ["5文字の途中", 5, 1, "3"],
    ["6文字の途中", 6, 4, "4"],
    ["7文字の途中", 7, 5, "5"],
    ["7文字の終わり", 7, 6, null],
  ])(
    "%sを開ける問題のレベルを決めること",
    (_, wordLength, openedIndex, expected) => {
      const level = findKotobaAteLevel({
        answer: "か".repeat(wordLength),
        openedIndex,
      });

      expect(level).toBe(expected);
    },
  );
});
