import { getPlaySceneAttributes } from "@/components/play-scene";
import type { HitofudePuzzleBoard } from "@/games/hitofude-puzzle/puzzle/board";
import { isHitofudePuzzleDeadEnd } from "@/games/hitofude-puzzle/puzzle/rules";
import { HitofudePuzzleFigure } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleFigure";
import {
  getHitofudePuzzleFigureCellBoxStyle,
  getHitofudePuzzleFigureSide,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-size";
import { hitofudePuzzleGroundDesign } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-ground-design";

type HowToPlayFigureProps = {
  board: HitofudePuzzleBoard;
  path: readonly number[];
  pressedCell?: number | null;
};

const sceneAttributes = getPlaySceneAttributes(hitofudePuzzleGroundDesign);

export function HowToPlayFigure({
  board,
  path,
  pressedCell = null,
}: HowToPlayFigureProps) {
  const side = getHitofudePuzzleFigureSide(board.size);
  return (
    <span
      {...sceneAttributes}
      className="relative block shrink-0"
      style={{ ...sceneAttributes.style, width: side, height: side }}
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
