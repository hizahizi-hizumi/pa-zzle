import { isLightUpSolved } from "@/games/light-up/puzzle/rules";
import {
  removalCountFlows,
  removalCountRows,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { createLightUpRemovalCountFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/removal-count-flows";

function writeRows({
  board,
  placements,
}: {
  board: { size: number };
  placements: readonly (string | null)[];
}): string[] {
  const notations = placements.map((placement, cellIndex) => {
    if (placement === "bulb") {
      return "*";
    }
    if (placement === "mark") {
      return "x";
    }
    return removalCountRows.join("")[cellIndex] ?? "";
  });
  return Array.from({ length: board.size }, (_, row) =>
    notations.slice(row * board.size, (row + 1) * board.size).join(""),
  );
}

const flows = removalCountFlows.map(
  (flow) => [flow.caption, createLightUpRemovalCountFigure(flow)] as const,
);

describe("createLightUpRemovalCountFigure", () => {
  test("どの流れも、右上に電球・左下に印のある同じ姿から始めること", () => {
    const firstFrames = flows.map(([, figure]) =>
      writeRows(
        figure.frames[0]?.figure ?? { board: { size: 0 }, placements: [] },
      ),
    );

    expect(firstFrames).toEqual(flows.map(() => ["#*", "x#"]));
  });

  test.each([
    ["同じマスを/続けて押す", [["#x", "x#"]], ["押す"], 0],
    [
      "ほかのマスを/押してから/戻って押す",
      [
        ["#*", ".#"],
        ["#x", ".#"],
      ],
      ["押す", "押す"],
      1,
    ],
    [
      "ほかのマスを/押してから/「待った」で消す",
      [
        ["#*", ".#"],
        ["#.", "x#"],
      ],
      ["押す", "待った/2回"],
      1,
    ],
    [
      "ほかのマスを/押してから/「盤面を戻す」",
      [
        ["#*", ".#"],
        ["#.", ".#"],
      ],
      ["押す", "盤面を/戻す"],
      1,
    ],
  ] as const)(
    "%s の流れのコマ・矢印の言葉・外した電球の数が、本番の session で手を進めた結果と合うこと",
    (caption, expectedFrames, expectedSteps, expectedCount) => {
      const figure = flows.find(([name]) => name === caption)?.[1];

      const frames = figure?.frames
        .slice(1)
        .map((frame) => writeRows(frame.figure));

      expect(frames).toEqual(expectedFrames);
      expect(figure?.steps).toEqual(expectedSteps);
      expect(figure?.removedBulbCount).toBe(expectedCount);
    },
  );

  test("どのコマも、解けた盤面にならないこと", () => {
    const solved = flows.flatMap(([, figure]) =>
      figure.frames.filter(({ figure: { board, placements } }) =>
        isLightUpSolved(board, placements),
      ),
    );

    expect(solved).toEqual([]);
  });

  test("押して進めたコマには、押した床を持たせること", () => {
    const [, figure] = flows[1] ?? [];

    const pressed = figure?.frames.map(({ pressedCell }) => pressedCell);

    expect(pressed).toEqual([undefined, 2, 1]);
  });
});
