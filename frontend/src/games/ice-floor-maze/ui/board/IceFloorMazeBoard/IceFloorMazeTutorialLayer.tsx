import type { CSSProperties } from "react";

import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import {
  getIceFloorMazeCellPosition,
  type IceFloorMazeBoard,
} from "@/games/ice-floor-maze/puzzle/board";
import { getIceFloorMazeBoardViewBox } from "@/games/ice-floor-maze/ui/board/board-geometry";
import type { IceFloorMazeCellCue } from "@/games/ice-floor-maze/ui/board/cell-cue";

type IceFloorMazeTutorialLayerProps = {
  board: IceFloorMazeBoard;
  cue: IceFloorMazeCellCue | null;
  spotlitCells: readonly number[];
};

type CellRect = { x: number; y: number; width: number; height: number };

/** 隣り合うマスを個別に抜くと覆いの細い継ぎ目が残るため、連続したマスを1つの長方形にまとめる。 */
function mergeCellRects(
  board: IceFloorMazeBoard,
  cells: readonly number[],
): CellRect[] {
  const spotlit = new Set(cells);
  const rows: CellRect[] = [];
  for (let y = 0; y < board.height; y += 1) {
    for (let x = 0; x < board.width; x += 1) {
      if (!spotlit.has(y * board.width + x)) {
        continue;
      }
      const last = rows.at(-1);
      if (last && last.y === y && last.x + last.width === x) {
        last.width += 1;
      } else {
        rows.push({ x, y, width: 1, height: 1 });
      }
    }
  }
  const merged: CellRect[] = [];
  for (const row of rows) {
    const above = merged.find(
      (rect) =>
        rect.x === row.x &&
        rect.width === row.width &&
        rect.y + rect.height === row.y,
    );
    if (above) {
      above.height += 1;
    } else {
      merged.push({ ...row });
    }
  }
  return merged;
}

function getRectStyle(board: IceFloorMazeBoard, rect: CellRect): CSSProperties {
  const viewBox = getIceFloorMazeBoardViewBox(board);
  return {
    left: `${((rect.x - viewBox.minX) / viewBox.width) * 100}%`,
    top: `${((rect.y - viewBox.minY) / viewBox.height) * 100}%`,
    width: `${(rect.width / viewBox.width) * 100}%`,
    height: `${(rect.height / viewBox.height) * 100}%`,
  };
}

function getCellStyle(
  board: IceFloorMazeBoard,
  cellIndex: number,
): CSSProperties {
  return getRectStyle(board, {
    ...getIceFloorMazeCellPosition(board, cellIndex),
    width: 1,
    height: 1,
  });
}

export function IceFloorMazeTutorialLayer({
  board,
  cue,
  spotlitCells,
}: IceFloorMazeTutorialLayerProps) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {mergeCellRects(board, spotlitCells).map((rect) => (
        <span
          key={`${rect.x},${rect.y}`}
          className="absolute"
          style={getRectStyle(board, rect)}
        >
          <TutorialSpotlight active className="inset-0" />
        </span>
      ))}
      {cue ? (
        <span
          data-cell-cue={cue.cellIndex}
          className="absolute"
          style={getCellStyle(board, cue.cellIndex)}
        >
          {/* マスの縁は抜いた所と覆いの境目に重なり、印の線が覆いの縁に紛れるので、マスの内側に引く。 */}
          <span className="absolute inset-1">
            <TutorialCue kind="mark" recallId={cue.recallId} />
          </span>
        </span>
      ) : null}
      {cue?.swipe ? (
        <span
          data-swipe-cue={cue.swipe.cellIndex}
          className="absolute"
          style={getCellStyle(board, cue.swipe.cellIndex)}
        >
          {/* 駒のマスの下は盤面の外か別のマスなので、指は駒のマスの中から滑らせる。 */}
          <span className="absolute inset-1">
            <TutorialCue
              kind="pointer"
              recallId={cue.recallId}
              placement="center"
              swipe={cue.swipe.direction}
              outlined={false}
            />
          </span>
        </span>
      ) : null}
    </div>
  );
}

export const _private = { mergeCellRects };
