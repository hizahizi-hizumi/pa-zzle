import { isLightUpSolved } from "@/games/light-up/puzzle/rules";
import {
  createLightUpSession,
  getLightUpSessionRemovedBulbCount,
  type LightUpSession,
  placeLightUpSessionCell,
  pressLightUpSessionCell,
} from "@/games/light-up/session/session";
import {
  parseLightUpFigure,
  removalCountFlows,
  removalCountRows,
} from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { createLightUpRemovalCountFigure } from "@/games/light-up/ui/LightUpHowToPlayDialog/removal-count-flows";

function pressAll(
  session: LightUpSession,
  cellIndices: readonly number[],
): LightUpSession {
  return cellIndices.reduce(
    (current, cellIndex) =>
      pressLightUpSessionCell(current, cellIndex, "primary", 0),
    session,
  );
}

const sessionWithLowerLeftMarked = placeLightUpSessionCell(
  createLightUpSession(parseLightUpFigure(removalCountRows), 0),
  2,
  "mark",
  0,
);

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
  test("どの流れも、右上にカメラ・左下に印のある同じ姿から始めること", () => {
    const firstFrames = flows.map(([, figure]) =>
      writeRows(
        figure.frames[0]?.figure ?? { board: { size: 0 }, placements: [] },
      ),
    );

    expect(firstFrames).toEqual(flows.map(() => ["#*", "x#"]));
  });

  test.each([
    ["置いてすぐ/同じ床を/押して消す", [["#.", "x#"]], ["押す"], 0],
    [
      "ほかの床を/押してから/戻って/押して消す",
      [
        ["#*", ".#"],
        ["#.", ".#"],
      ],
      ["押す", "押す"],
      1,
    ],
    [
      "戻って/押して消してから/続けて押して/カメラに戻す",
      [
        ["#*", ".#"],
        ["#.", ".#"],
      ],
      ["押す", "押す"],
      0,
    ],
    [
      "ほかの床を/押してから/「待った」で消す",
      [
        ["#*", ".#"],
        ["#.", "x#"],
      ],
      ["押す", "待った/2回"],
      1,
    ],
    ["置いてすぐ/「待った」", [["#.", "x#"]], ["待った"], 0],
    ["置いてすぐ/「盤面を戻す」", [["#.", ".#"]], ["盤面を/戻す"], 1],
  ] as const)(
    "%s の流れのコマ・矢印の言葉・外したカメラの数が、本番の session で手を進めた結果と合うこと",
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

  test("戻す手のある流れだけに、戻す手の言葉を添えること", () => {
    const returnSteps = flows.map(([, figure]) => figure.returnStep);

    expect(returnSteps).toEqual([
      undefined,
      undefined,
      "押す",
      undefined,
      undefined,
      undefined,
    ]);
  });

  describe("カメラを置いてからほかの床を押した後の場合", () => {
    const pressedOther = pressAll(sessionWithLowerLeftMarked, [1, 2]);

    test("戻ってカメラを消した床を続けて押すと、最後の1つ前のコマと同じ姿に戻り、外したカメラを数えないこと", () => {
      const returned = pressAll(pressedOther, [1, 1]);

      expect(returned.puzzleState).toEqual(pressedOther.puzzleState);
      expect(getLightUpSessionRemovedBulbCount(returned)).toBe(0);
    });
  });
});

describe("壁を押した場合", () => {
  test("壁を押しても離れたことにならず、続けて押して外したカメラは数えないこと", () => {
    const session = pressAll(sessionWithLowerLeftMarked, [1, 0, 1]);

    expect(session.puzzleState[1]).toBeNull();
    expect(getLightUpSessionRemovedBulbCount(session)).toBe(0);
  });
});
