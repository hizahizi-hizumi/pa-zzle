import { removalCountFlows } from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import {
  createTentsRemovalCountFigure,
  type TentsRemovalCountFrame,
} from "@/games/tents/ui/TentsHowToPlayDialog/removal-count-flows";

const notations = { tent: "A", grass: "x" } as const;

function writeRows({
  figure: { board, placements },
}: TentsRemovalCountFrame): string[] {
  const cells = placements.map((placement, cellIndex) =>
    board.squares[cellIndex] === "tree"
      ? "T"
      : placement === null
        ? "."
        : notations[placement],
  );
  return Array.from({ length: board.size }, (_, row) =>
    cells.slice(row * board.size, (row + 1) * board.size).join(""),
  );
}

const flows = removalCountFlows.map((flow) => ({
  caption: flow.caption,
  figure: createTentsRemovalCountFigure(flow),
}));

describe("createTentsRemovalCountFigure", () => {
  test("どの流れも、テントを張った直後の同じ姿から始めること", () => {
    const firstFrames = flows.map(({ figure }) =>
      figure.frames.slice(0, 1).map(writeRows),
    );

    expect(firstFrames).toEqual(flows.map(() => [["TA", ".x"]]));
  });

  test("コマ・矢印の言葉・押したマス・外したテントの数が、本番の session で手を進めた結果と合うこと", () => {
    const written = flows.map(({ caption, figure }) => ({
      caption,
      frames: figure.frames.slice(1).map((frame) => writeRows(frame).join("/")),
      pressedCells: figure.frames.slice(1).map((frame) => frame.pressedCell),
      steps: figure.steps,
      returnStep: figure.returnStep,
      removedTentCount: figure.removedTentCount,
    }));

    expect(written).toEqual([
      {
        caption: "張った直後に/続けて押す",
        frames: ["Tx/.x"],
        pressedCells: [1],
        steps: ["押す"],
        returnStep: undefined,
        removedTentCount: 0,
      },
      {
        caption: "張った直後に/「待った」",
        frames: ["T./.x"],
        pressedCells: [undefined],
        steps: ["待った"],
        returnStep: undefined,
        removedTentCount: 0,
      },
      {
        caption: "ほかのマスを/押した後に/外す",
        frames: ["TA/..", "Tx/.."],
        pressedCells: [3, 1],
        steps: ["押す", "押す"],
        returnStep: undefined,
        removedTentCount: 1,
      },
      {
        caption: "外した直後に/続けて押して/テントに戻す",
        frames: ["TA/..", "Tx/.."],
        pressedCells: [3, 1],
        steps: ["押す", "押す"],
        returnStep: "押す/2回",
        removedTentCount: 0,
      },
      {
        caption: "ほかのマスを/押した後に/「待った」で消す",
        frames: ["TA/..", "T./.x"],
        pressedCells: [3, undefined],
        steps: ["押す", "待った/2回"],
        returnStep: undefined,
        removedTentCount: 1,
      },
      {
        caption: "「盤面を戻す」で/消す",
        frames: ["T./.."],
        pressedCells: [undefined],
        steps: ["盤面を/戻す"],
        returnStep: undefined,
        removedTentCount: 1,
      },
    ]);
  });
});
