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
import { cn } from "@/lib/utils";

type SlidePuzzleHoleProps = {
  cellIndex: number;
  boardSize: SlidePuzzleBoardSize;
  spotlit: boolean;
  /** 完成して、空白のマスのへこみを消した姿で見せるか。 */
  filledIn: boolean;
};

export function SlidePuzzleHole({
  cellIndex,
  boardSize,
  spotlit,
  filledIn,
}: SlidePuzzleHoleProps) {
  const row = getSlidePuzzleRow(cellIndex, boardSize);
  const column = getSlidePuzzleColumn(cellIndex, boardSize);
  return (
    <span
      data-clear={filledIn ? "vanish" : undefined}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute top-0 left-0",
        tileSizeClassByBoardSize[boardSize],
        filledIn && "opacity-0",
      )}
      style={{ transform: `translate(${column * 100}%, ${row * 100}%)` }}
    >
      <span
        className={cn(
          "absolute",
          tileFaceShapeClassName,
          playPartStyles.hollow,
        )}
      />
      <TutorialSpotlight active={spotlit} className={tileFaceShapeClassName} />
    </span>
  );
}
