import {
  type EquationBox,
  layoutEquationGrid,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/use-equation-grid";

/** 5列で幅 200px の式。目の一辺は 20px。 */
function equationAt(
  left: number,
  top: number,
  nudge: { x: number; y: number } = { x: 0, y: 0 },
): EquationBox {
  return {
    left: left + nudge.x,
    top: top + nudge.y,
    width: 200,
    height: 120,
    columnCount: 5,
    nudgeX: nudge.x,
    nudgeY: nudge.y,
  };
}

const ground = { left: 10, top: 20 };

describe("layoutEquationGrid", () => {
  test("目の一辺を最初の式のマスの半分にし、罫線の交わる点を最初の式の左上に置くこと", () => {
    expect(layoutEquationGrid(ground, [equationAt(30, 50)])?.grid).toEqual({
      cellPx: 20,
      originXPx: 20,
      originYPx: 30,
    });
  });

  test.each([150, 137, 96, 24.5])(
    "横に並んだ式の間が %spx でも、2つ目の式を目の倍数の位置へ寄せること",
    (gap) => {
      const second = 30 + 200 + gap;
      const layout = layoutEquationGrid(ground, [
        equationAt(30, 50),
        equationAt(second, 50),
      ]);
      const nudge = layout!.nudges[0]!;

      expect([(second + nudge.x - 30) % 20, nudge.y]).toEqual([0, 0]);
    },
  );

  test.each([12, 48, 33.5])(
    "縦に並んだ式の間が %spx でも、2つ目の式を目の倍数の位置へ下げること",
    (gap) => {
      const second = 50 + 120 + gap;
      const layout = layoutEquationGrid(ground, [
        equationAt(30, 50),
        equationAt(30, second),
      ]);
      const nudge = layout!.nudges[0]!;

      expect([nudge.x, (second + nudge.y - 50) % 20]).toEqual([0, 0]);
    },
  );

  test("足した間で寄せた後に測り直しても、同じ間を返すこと", () => {
    const first = layoutEquationGrid(ground, [
      equationAt(30, 50),
      equationAt(30 + 200 + 137, 50),
    ]);
    const again = layoutEquationGrid(ground, [
      equationAt(30, 50),
      equationAt(30 + 200 + 137, 50, first!.nudges[0]),
    ]);

    expect(again!.nudges).toEqual(first!.nudges);
  });

  test("式が描かれる前は罫線を決めないこと", () => {
    expect(
      layoutEquationGrid(ground, [{ ...equationAt(0, 0), width: 0 }]),
    ).toBeNull();
  });
});
