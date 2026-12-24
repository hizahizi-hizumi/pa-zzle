import {
  getSlidePuzzleBoardSize,
  SLIDE_PUZZLE_BLANK,
  type SlidePuzzleBoard,
  type SlidePuzzleBoardSize,
  type SlidePuzzleTile,
} from "@/games/slide-puzzle/puzzle/state";
import { SlidePuzzleTileFace } from "@/games/slide-puzzle/ui/board/SlidePuzzleTileFace";
import { SlidePuzzleTray } from "@/games/slide-puzzle/ui/board/SlidePuzzleTray";
import { SlidePuzzleGround } from "@/games/slide-puzzle/ui/SlidePuzzleGround";
import { cn } from "@/lib/utils";

const gridClassByBoardSize: Record<SlidePuzzleBoardSize, string> = {
  3: "grid-cols-3 grid-rows-3",
  4: "grid-cols-4 grid-rows-4",
  5: "grid-cols-5 grid-rows-5",
};

type HowToPlayFigureProps = {
  board: SlidePuzzleBoard;
  pressedTile: SlidePuzzleTile | null;
};

export function HowToPlayFigure({ board, pressedTile }: HowToPlayFigureProps) {
  const boardSize = getSlidePuzzleBoardSize(board);
  return (
    <SlidePuzzleGround shape="figure-frame">
      <div
        className="aspect-square"
        style={{ width: "calc(min((100cqw - 5rem) / 2, 15rem) - 0.75rem)" }}
      >
        <SlidePuzzleTray>
          <span
            className={cn("grid size-full", gridClassByBoardSize[boardSize])}
          >
            {board.map((tile) => (
              <span key={tile} className="p-(--tile-gap)">
                {tile === SLIDE_PUZZLE_BLANK ? null : (
                  <SlidePuzzleTileFace tile={tile} boardSize={boardSize}>
                    {tile === pressedTile ? (
                      <span
                        data-pressed-tile
                        className="pointer-events-none absolute inset-0 rounded-[inherit] ring-2 ring-foreground ring-inset"
                      />
                    ) : null}
                  </SlidePuzzleTileFace>
                )}
              </span>
            ))}
          </span>
        </SlidePuzzleTray>
      </div>
    </SlidePuzzleGround>
  );
}
