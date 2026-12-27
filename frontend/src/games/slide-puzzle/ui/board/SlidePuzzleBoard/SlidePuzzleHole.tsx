import { playPartStyles } from "@/components/play-part-styles";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import {
  getSlidePuzzleColumn,
  getSlidePuzzleRow,
  type SlidePuzzleBoardSize,
} from "@/games/slide-puzzle/puzzle/state";
import {
  tileFaceShapeClassName,
  tileSizeClassByBoardSize,
} from "@/games/slide-puzzle/ui/board/SlidePuzzleBoard/SlidePuzzleTile";
import { TILE_SLIDE_DURATION_MS } from "@/games/slide-puzzle/ui/board/slide-motion";
import { cn } from "@/lib/utils";

type SlidePuzzleHoleProps = {
  cellIndex: number;
  boardSize: SlidePuzzleBoardSize;
  blank: boolean;
  spotlit: boolean;
  slideAnimated: boolean;
};

export function SlidePuzzleHole({
  cellIndex,
  boardSize,
  blank,
  spotlit,
  slideAnimated,
}: SlidePuzzleHoleProps) {
  const row = getSlidePuzzleRow(cellIndex, boardSize);
  const column = getSlidePuzzleColumn(cellIndex, boardSize);
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 left-0 ${tileSizeClassByBoardSize[boardSize]}`}
      style={{ transform: `translate(${column * 100}%, ${row * 100}%)` }}
    >
      <span
        className={cn(
          "absolute",
          tileFaceShapeClassName,
          // タイルの下の穴は、縁の光だけがタイルの外へ出るので切り落とす。
          blank
            ? "[clip-path:inset(-4px)]"
            : "[clip-path:inset(0_round_var(--radius-md))]",
          slideAnimated && "motion-reduce:transition-none",
        )}
        style={
          slideAnimated
            ? {
                // タイルが滑り終わるのに合わせて切り替える。
                transition: `clip-path 0s linear ${TILE_SLIDE_DURATION_MS}ms`,
              }
            : undefined
        }
      >
        <span
          className={cn(
            "block size-full rounded-[inherit]",
            playPartStyles.hollow,
          )}
        />
      </span>
      <TutorialSpotlight active={spotlit} className={tileFaceShapeClassName} />
    </span>
  );
}
