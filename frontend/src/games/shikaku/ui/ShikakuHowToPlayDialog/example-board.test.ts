import {
  createShikakuRectangleBetweenCells,
  getShikakuRectangleArea,
  listShikakuRectangleCellIndices,
} from "@/games/shikaku/puzzle/board";
import {
  drawShikakuRectangle,
  drawShikakuRectangles,
  removeShikakuRectangleAt,
} from "@/games/shikaku/puzzle/transitions";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";
import {
  countShikakuExampleTracedCells,
  createShikakuExampleRectangles,
  isShikakuExampleChanged,
  judgeShikakuExample,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/example-board";
import {
  areaExamples,
  coverExamples,
  drawExample,
  placementExamples,
  placementSolution,
  redrawExample,
  type ShikakuHowToPlayExample,
  singleClueExamples,
} from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";

function followHint(
  { board, hint }: ShikakuHowToPlayExample,
  rectangles: readonly ShikakuDrawnRectangle[],
): readonly ShikakuDrawnRectangle[] {
  switch (hint.type) {
    case "press":
      return removeShikakuRectangleAt(board, rectangles, hint.cell);
    case "trace":
      return drawShikakuRectangle(
        board,
        rectangles,
        createShikakuRectangleBetweenCells(board, hint.startCell, hint.endCell),
      );
    case "trace-back":
      return rectangles;
  }
}

describe("judgeShikakuExample", () => {
  const cases = [
    [
      "area",
      areaExamples,
      [
        ["allowed 6マス", "disallowed 4マス"],
        ["disallowed 4マス", "allowed 6マス"],
      ],
    ],
    [
      "single-clue",
      singleClueExamples,
      [
        ["allowed 数字が1つ", "disallowed 数字が2つ"],
        ["disallowed 数字が2つ", "allowed 数字が1つ"],
      ],
    ],
    [
      "cover",
      coverExamples,
      [
        ["allowed 余りなし", "incomplete 余り6マス"],
        ["incomplete 余り6マス", "allowed 余りなし"],
      ],
    ],
    [
      "placement",
      placementExamples,
      [
        ["allowed 余りも分けられる", "disallowed 余りを分けられない"],
        ["disallowed 余りを分けられない", "allowed 余りも分けられる"],
      ],
    ],
  ] as const;

  test.each(cases)(
    "%s の対を、触る前と手がかりの手の後で、今の盤面どおりに判定すること",
    (rule, examples, expected) => {
      const judgments = examples.map((example) => {
        const initial = createShikakuExampleRectangles(example);
        return [initial, followHint(example, initial)].map((rectangles) => {
          const { verdict, label, ruleReason } = judgeShikakuExample(rule, {
            board: example.board,
            rectangles,
          });
          return `${verdict} ${ruleReason ?? label}`;
        });
      });

      expect(judgments).toEqual(expected);
    },
  );

  const { board } = areaExamples[0];
  const otherCases = [
    ["四角が無い", [], "incomplete", ""],
    [
      "数字の無い四角がある",
      [{ top: 0, left: 0, height: 1, width: 2 }],
      "disallowed",
      "数字が無い",
    ],
    [
      "数字の2つ入った四角がある",
      [{ top: 1, left: 1, height: 2, width: 2 }],
      "disallowed",
      "数字が2つ",
    ],
  ] as const;

  test.each(otherCases)(
    "%s 盤面では、起きたことをそのまま言うこと",
    (_, drawn, verdict, label) => {
      const judgment = judgeShikakuExample("area", {
        board,
        rectangles: drawShikakuRectangles(board, drawn),
      });

      expect(judgment).toEqual({ verdict, label });
    },
  );

  test("placement で、答えの四角がそろうと、余りの無い盤面と判定すること", () => {
    const [{ board: placementBoard }] = placementExamples;

    const judgment = judgeShikakuExample("placement", {
      board: placementBoard,
      rectangles: drawShikakuRectangles(placementBoard, placementSolution),
    });

    expect(judgment).toEqual({ verdict: "allowed", label: "余りなし" });
  });
});

describe("isShikakuExampleChanged", () => {
  const [example] = coverExamples;
  const initial = createShikakuExampleRectangles(example);

  test("四角を消すと変わり、同じ四角を引き直すと、引いた順が違っても元の形に戻ったとみなすこと", () => {
    const removed = removeShikakuRectangleAt(example.board, initial, 0);
    const redrawn = drawShikakuRectangle(
      example.board,
      removed,
      example.drawn[0]!,
    );

    const changes = [initial, removed, redrawn].map((rectangles) =>
      isShikakuExampleChanged(example, rectangles),
    );

    expect(changes).toEqual([false, true, false]);
  });
});

describe("操作の例の手がかりの手", () => {
  test("引く例では、数字とマスの数が合う四角ができて包まれること", () => {
    const [drawn, ...others] = followHint(drawExample, []);

    expect(drawn).toEqual({
      top: 0,
      left: 0,
      height: 2,
      width: 3,
      wrapIndex: expect.any(Number),
    });
    expect(others).toEqual([]);
  });

  test("引く例の手がかりで囲むマスの数が、できた四角のマスの数と同じになること", () => {
    const [drawn] = followHint(drawExample, []);

    const count = countShikakuExampleTracedCells(drawExample);

    expect(count).toBe(drawn && getShikakuRectangleArea(drawn));
  });

  test("重ねて引く例では、1マスだけ重なる前の四角が消えて、新しい四角だけが残ること", () => {
    const initial = createShikakuExampleRectangles(redrawExample);
    const { board } = redrawExample;

    const result = followHint(redrawExample, initial);

    const [before, after] = [initial, result].map((rectangles) =>
      rectangles.flatMap((rectangle) =>
        listShikakuRectangleCellIndices(board, rectangle),
      ),
    );
    expect(result).toHaveLength(1);
    expect(before?.filter((cell) => after?.includes(cell))).toHaveLength(1);
    expect(result[0]?.wrapIndex).not.toBeNull();
  });
});
