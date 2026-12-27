import { playPartStyles } from "@/components/play-part-styles";
import {
  getSlidePuzzleBoardSize,
  SLIDE_PUZZLE_BLANK,
  type SlidePuzzleBoard,
  type SlidePuzzleBoardSize,
  type SlidePuzzleTile,
} from "@/games/slide-puzzle/puzzle/state";
import { SlidePuzzleCells } from "@/games/slide-puzzle/ui/board/SlidePuzzleCells";
import { SlidePuzzleTileFace } from "@/games/slide-puzzle/ui/board/SlidePuzzleTileFace";
import {
  EXAMPLE_GROUND_PADDING_PX,
  HowToPlayGround,
} from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog/HowToPlayGround";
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
    <HowToPlayGround padding={EXAMPLE_GROUND_PADDING_PX}>
      <div
        className="aspect-square"
        style={{
          width: `calc(min((100cqw - 5rem) / 2, 15rem) - ${EXAMPLE_GROUND_PADDING_PX * 2}px)`,
        }}
      >
        <SlidePuzzleCells>
          <span
            className={cn("grid size-full", gridClassByBoardSize[boardSize])}
          >
            {board.map((tile) => (
              <span key={tile} className="p-(--tile-gap)">
                {tile === SLIDE_PUZZLE_BLANK ? (
                  <span
                    className={cn(
                      "block size-full rounded-md",
                      playPartStyles.hollow,
                    )}
                  />
                ) : (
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
        </SlidePuzzleCells>
      </div>
    </HowToPlayGround>
  );
}
