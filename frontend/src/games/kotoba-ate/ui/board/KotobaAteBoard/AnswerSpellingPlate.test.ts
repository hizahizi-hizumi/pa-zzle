import { _private } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/AnswerSpellingPlate";

const { getPlatePlacement } = _private;

describe("getPlatePlacement", () => {
  test.each([
    ["7行の盤面で、下に2行ある", 4, 7, { rowIndex: 5, rowSpan: 2 }],
    ["7行の盤面で、下に1行だけある", 5, 7, { rowIndex: 3, rowSpan: 2 }],
    ["7行の盤面で、下に1行も無い", 6, 7, { rowIndex: 4, rowSpan: 2 }],
    ["3行の盤面で、下に1行だけある", 1, 3, { rowIndex: 2, rowSpan: 1 }],
  ])(
    "%sときに、当たった行を隠さず、盤面に収まる所を選ぶこと",
    (_, answerRowIndex, boardRowCount, expected) => {
      const placement = getPlatePlacement(answerRowIndex, boardRowCount);

      expect(placement).toEqual(expected);
    },
  );
});
