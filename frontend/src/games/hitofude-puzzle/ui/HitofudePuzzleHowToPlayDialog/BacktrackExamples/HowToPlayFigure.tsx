import type { HitofudePuzzleBoard } from "@/games/hitofude-puzzle/puzzle/board";
import { isHitofudePuzzleDeadEnd } from "@/games/hitofude-puzzle/puzzle/rules";
import { HitofudePuzzleFigure } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleFigure";
import { hitofudePuzzleGroundClassName } from "@/games/hitofude-puzzle/ui/HitofudePuzzleGround";
import {
  getHitofudePuzzleFigureCellBoxStyle,
  getHitofudePuzzleFigureSide,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-size";
import { cn } from "@/lib/utils";

type HowToPlayFigureProps = {
  board: HitofudePuzzleBoard;
  path: readonly number[];
  pressedCell?: number | null;
};

export function HowToPlayFigure({
  board,
  path,
  pressedCell = null,
}: HowToPlayFigureProps) {
  const side = getHitofudePuzzleFigureSide(board.size);
  return (
    <span
      // 穴と縁の欠けを本番と同じ色で見せるため、同じ地を敷く。
      className={cn("relative block shrink-0", hitofudePuzzleGroundClassName)}
      style={{ width: side, height: side }}
    >
      <HitofudePuzzleFigure
        board={board}
        path={path}
        isDeadEnd={isHitofudePuzzleDeadEnd(board, path)}
        solved={false}
      />
      {pressedCell === null ? null : (
        <span
          data-pressed-cell={pressedCell}
          className="absolute"
          style={getHitofudePuzzleFigureCellBoxStyle(board.size, pressedCell)}
        >
          <span className="absolute inset-[6%] rounded-[22%] border-(length:--border-width-strong) border-muted-foreground" />
        </span>
      )}
    </span>
  );
}
