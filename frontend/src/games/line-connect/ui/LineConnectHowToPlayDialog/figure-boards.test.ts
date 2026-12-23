import {
  isLineConnectSolved,
  listLineConnectLeftoverCells,
} from "@/games/line-connect/puzzle/rules";
import { drawLineConnectGrip } from "@/games/line-connect/puzzle/transitions";
import {
  coverageFigures,
  cutFigures,
  howToPlayBoard,
} from "@/games/line-connect/ui/LineConnectHowToPlayDialog/figure-boards";

describe("coverageFigures", () => {
  test("完成の例が決まりを全部満たすこと", () => {
    const solved = isLineConnectSolved(
      howToPlayBoard,
      coverageFigures.covered.lines,
    );

    expect(solved).toBe(true);
  });

  test("余る例が、全部つながってマスだけが余ること", () => {
    const cells = listLineConnectLeftoverCells(
      howToPlayBoard,
      coverageFigures.leftover.lines,
    );

    expect(cells).toEqual([8, 12]);
  });
});

describe("cutFigures", () => {
  test("通った後の例が、本番の線の切れ方と同じであること", () => {
    const [, , crossingPath] = cutFigures.after.lines;
    const lines = drawLineConnectGrip(
      howToPlayBoard,
      cutFigures.before.lines,
      { line: 2, path: crossingPath },
      [],
    );

    expect(lines).toEqual(cutFigures.after.lines);
  });
});
