import {
  isShikakuRectangleFitting,
  isShikakuSolved,
} from "@/games/shikaku/puzzle/rules";
import {
  areaExamples,
  coverExamples,
  goalFigure,
  type ShikakuFigure,
  singleClueExamples,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";

function isEveryRectangleFitting({ board, rectangles }: ShikakuFigure) {
  return rectangles.every((rectangle) =>
    isShikakuRectangleFitting(board, rectangle),
  );
}

describe("遊び方の図の盤面", () => {
  test("ゴールの盤面が、余りなく切り分けたクリアの盤面であること", () => {
    const solved = isShikakuSolved(goalFigure.board, goalFigure.rectangles);

    expect(solved).toBe(true);
  });

  test.each([...areaExamples, ...singleClueExamples])(
    "四角の例 %# の判定が、本番の判定と一致すること",
    ({ figure, verdict }) => {
      const fitting = isEveryRectangleFitting(figure);

      expect(fitting ? "allowed" : "disallowed").toBe(verdict);
    },
  );

  test.each(coverExamples)(
    "余りなく切り分ける例 %# の判定が、本番のクリアの判定と一致すること",
    ({ figure, verdict }) => {
      const solved = isShikakuSolved(figure.board, figure.rectangles);
      const fitting = isEveryRectangleFitting(figure);

      expect(solved ? "allowed" : "incomplete").toBe(verdict);
      expect(fitting).toBe(true);
    },
  );
});
