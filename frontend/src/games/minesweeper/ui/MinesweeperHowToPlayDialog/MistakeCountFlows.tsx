import { HowToPlayFlowFigures } from "@/components/HowToPlayFlowFigures";
import {
  chordMinesweeperExampleCell,
  createMinesweeperExampleBoard,
  type MinesweeperExampleBoard,
  revealMinesweeperExampleCell,
} from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/example-board";
import {
  type MinesweeperMistakeCountMove,
  mistakeCountMoves,
  mistakeCountStart,
} from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/HowToPlayBoard";

type MistakeCountFlowsProps = {
  measure: string;
};

type MistakeCountFrame = {
  example: MinesweeperExampleBoard;
  move?: MinesweeperMistakeCountMove;
};

// 6マスのほか、盤面2つの間隔と余白（2×24px）、矢印（28px）、図と矢印の間（2×8px）を確保する。
const figureCellSizeClassName =
  "[--minesweeper-figure-cell:min(40px,calc((100cqw-92px)/6))] lg:[--minesweeper-figure-cell:48px]";

function play(move: MinesweeperMistakeCountMove): MistakeCountFrame[] {
  const start = createMinesweeperExampleBoard(mistakeCountStart);
  const next =
    move.action === "chord"
      ? chordMinesweeperExampleCell(start, move.cellIndex)
      : revealMinesweeperExampleCell(start, move.cellIndex);
  return [{ example: start }, { example: next, move }];
}

function countSteppedMines(frames: readonly MistakeCountFrame[]): number {
  return frames.at(-1)?.example.puzzle.steppedMineCellIndices.length ?? 0;
}

export function MistakeCountFlows({ measure }: MistakeCountFlowsProps) {
  const flows = [
    {
      frames: play(mistakeCountMoves.mine),
      step: "開く",
      caption: "地雷のマスを/開く",
    },
    {
      frames: play(mistakeCountMoves.chord),
      step: "押す",
      caption: "旗の/場所が/違う/2を/押す",
    },
  ];
  return (
    // 外側に箱を作ると図の並びが変わるため、contentsで渡す。
    <div className={`contents ${figureCellSizeClassName}`}>
      <HowToPlayFlowFigures
        renderFrame={(frame: MistakeCountFrame) => (
          <HowToPlayBoard
            example={frame.example}
            size="inherited"
            pressedCellIndex={frame.move?.cellIndex}
          />
        )}
        figures={flows.map(({ frames, step, caption }) => ({
          frames,
          steps: [step],
          caption,
          count: { label: measure, value: `${countSteppedMines(frames)}個` },
        }))}
      />
    </div>
  );
}
