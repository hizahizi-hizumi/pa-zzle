import type { LightUpCellView } from "@/games/light-up/session/session";
import { getLightUpCellAccessibleName } from "@/games/light-up/ui/board/cell-accessible-name";

function createClueView(
  clueState: LightUpCellView["clueState"],
): LightUpCellView {
  return {
    square: { kind: "black", clue: 2 },
    placement: null,
    lit: false,
    conflicting: false,
    clueState,
  };
}

describe("getLightUpCellAccessibleName", () => {
  test("数字の柱は、比べがあれば数字と比べを読むこと", () => {
    const name = getLightUpCellAccessibleName(
      { row: 0, column: 1 },
      createClueView("exact"),
    );

    expect(name).toBe("1行2列 柱 数字2 ちょうど");
  });

  test("比べを出さない盤面でも、数字の柱の数字を読むこと", () => {
    const name = getLightUpCellAccessibleName(
      { row: 0, column: 1 },
      createClueView(null),
    );

    expect(name).toBe("1行2列 柱 数字2");
  });
});
