import { cleanup, render } from "@testing-library/react";

import { parseLineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  LINE_CONNECT_CUT_DISTANCE_ATTRIBUTE,
  lineConnectFigureParts,
} from "@/games/line-connect/ui/board/figure-parts";
import { LineConnectUnravelingLine } from "@/games/line-connect/ui/board/LineConnectFigure/LineConnectUnravelingLine";

const board = parseLineConnectBoard(["A....A"]);

afterEach(cleanup);

describe("LineConnectUnravelingLine", () => {
  const cases = [
    ["1マスで切れた線", [3], [-3, -2, -1, 1, 2]],
    ["続く2マスで切れた線", [2, 3], [-2, -1, 1, 2]],
    ["丸のすぐ隣で切れた線", [1], [-1, 1, 2, 3, 4]],
  ] as const;

  test.each(cases)(
    "%sを、残ったマスだけ、切れた所からの隔たりを添えて描くこと",
    (_, brokenCells, expected) => {
      const { container } = render(
        <svg aria-hidden="true">
          <LineConnectUnravelingLine
            board={board}
            cut={{ line: 0, route: [0, 1, 2, 3, 4, 5], brokenCells }}
          />
        </svg>,
      );
      const distances = Array.from(
        container.querySelectorAll(
          `[${lineConnectFigureParts.unravelingCloth}]`,
        ),
        (cloth) =>
          Number(cloth.getAttribute(LINE_CONNECT_CUT_DISTANCE_ATTRIBUTE)),
      );

      expect(distances).toEqual(expected);
    },
  );
});
