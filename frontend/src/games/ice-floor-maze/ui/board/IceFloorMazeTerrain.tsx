import { type ReactNode, useId } from "react";

import {
  getIceFloorMazeCellPosition,
  type IceFloorMazeBoard,
  type IceFloorMazeCell,
} from "@/games/ice-floor-maze/puzzle/board";
import {
  createIceFloorMazeInitialState,
  type IceFloorMazeState,
  type IceFloorMazeStateCell,
} from "@/games/ice-floor-maze/puzzle/state";
import type { IceFloorMazeCellFaceKind } from "@/games/ice-floor-maze/ui/board/cell-face-kind";
import {
  IceFloorMazeCellClipPaths,
  useIceFloorMazeCellClipIds,
} from "@/games/ice-floor-maze/ui/board/IceFloorMazeCellClipPaths";
import { IceFloorMazeCellFace } from "@/games/ice-floor-maze/ui/board/IceFloorMazeCellFace";
import { IceFloorMazeGround } from "@/games/ice-floor-maze/ui/board/IceFloorMazeTerrain/IceFloorMazeGround";
import { IceFloorMazeRockMass } from "@/games/ice-floor-maze/ui/board/IceFloorMazeTerrain/IceFloorMazeRockMass";
import {
  createIceFloorMazeDrawnCellPath,
  createIceFloorMazeEnclosedOutsidePath,
  listIceFloorMazeEnclosedOutsideCells,
} from "@/games/ice-floor-maze/ui/board/terrain-paths";

type IceFloorMazeTerrainProps = {
  board: IceFloorMazeBoard;
  state?: Pick<IceFloorMazeState, "cells" | "blocks">;
  beneathCellFaces?: ReactNode;
};

const cellAttributeByKind = {
  "brittle-rock": "data-brittle-rock-cell",
  "thin-ice": "data-thin-ice-cell",
  floor: "data-floor-cell",
  water: "data-water-cell",
  rubble: "data-rubble-cell",
  snow: "data-snow-cell",
  "snow-mound": "data-snow-mound-cell",
  "sliding-block": "data-sliding-block-cell",
} as const satisfies Record<IceFloorMazeCellFaceKind, string>;

const kindsUnderRockShadow: ReadonlySet<IceFloorMazeCellFaceKind> = new Set([
  "rubble",
  "thin-ice",
  "water",
]);

function getCellFaceKind(
  initial: IceFloorMazeCell,
  current: IceFloorMazeStateCell,
): IceFloorMazeCellFaceKind | null {
  if (initial === "brittle-rock" && current === "ice") {
    return "rubble";
  }
  return current === "ice" || current === "outside" || current === "rock"
    ? null
    : current;
}

export function IceFloorMazeTerrain({
  board,
  state,
  beneathCellFaces,
}: IceFloorMazeTerrainProps) {
  const clipIds = useIceFloorMazeCellClipIds();
  const iceAreaClipId = `ifm${useId().replace(/[^a-zA-Z0-9]/g, "")}-ice-area`;
  const enclosedOutside = listIceFloorMazeEnclosedOutsideCells(board);
  // 初期盤面の駒の位置は描かないので、どのマスを渡しても同じ。
  const { cells, blocks } = state ?? createIceFloorMazeInitialState(board, 0);
  const cellFaces = listCellFaces(board, cells);
  // 床で止まった滑りの跡を隠さないため、床を跡より先に描く。
  const floorFaces = cellFaces.filter(({ kind }) => kind === "floor");
  const facesUnderRockShadow = cellFaces.filter(({ kind }) =>
    kindsUnderRockShadow.has(kind),
  );
  const raisedFaces = cellFaces.filter(
    ({ kind }) => kind !== "floor" && !kindsUnderRockShadow.has(kind),
  );

  return (
    <g>
      <IceFloorMazeCellClipPaths ids={clipIds} />
      <defs>
        <clipPath id={iceAreaClipId}>
          <path
            d={
              createIceFloorMazeDrawnCellPath(board) +
              createIceFloorMazeEnclosedOutsidePath(board, enclosedOutside)
            }
          />
        </clipPath>
      </defs>
      <IceFloorMazeGround board={board} />
      {floorFaces.map(renderCellFace)}
      {beneathCellFaces}
      {facesUnderRockShadow.map(renderCellFace)}
      {/* 盤の端の岩場・もろい岩・雪山・氷の塊の影と陰を、氷の外へはみ出させない。 */}
      <g clipPath={`url(#${iceAreaClipId})`}>
        <IceFloorMazeRockMass
          board={board}
          cells={cells}
          enclosedOutside={enclosedOutside}
        />
        {raisedFaces.map(renderCellFace)}
        {blocks.map(renderBlock)}
      </g>
    </g>
  );

  function renderBlock(cellIndex: number) {
    const { x, y } = getIceFloorMazeCellPosition(board, cellIndex);
    return (
      <g
        key={cellIndex}
        transform={`translate(${x} ${y})`}
        {...{ [cellAttributeByKind["sliding-block"]]: cellIndex }}
      >
        {/* 塊の滑りと停止時の変形を独立した層で動かす。 */}
        <g data-block-shift="">
          <g
            data-cell-body=""
            style={{ transformBox: "fill-box", transformOrigin: "center" }}
          >
            <IceFloorMazeCellFace kind="sliding-block" clipIds={clipIds} />
          </g>
        </g>
      </g>
    );
  }

  function renderCellFace({ cellIndex, kind, x, y }: IceFloorMazeCellFaceItem) {
    return (
      <g
        key={`${cellIndex}-${kind}`}
        transform={`translate(${x} ${y})`}
        {...{ [cellAttributeByKind[kind]]: cellIndex }}
      >
        <g
          data-cell-body=""
          style={{ transformBox: "fill-box", transformOrigin: "50% 90%" }}
        >
          <IceFloorMazeCellFace
            kind={kind}
            clipIds={clipIds}
            cellIndex={cellIndex}
          />
        </g>
      </g>
    );
  }
}

type IceFloorMazeCellFaceItem = {
  cellIndex: number;
  kind: IceFloorMazeCellFaceKind;
  x: number;
  y: number;
};

function listCellFaces(
  board: IceFloorMazeBoard,
  cells: readonly IceFloorMazeStateCell[],
): IceFloorMazeCellFaceItem[] {
  return cells.flatMap((cell, cellIndex) => {
    const kind = getCellFaceKind(board.cells[cellIndex]!, cell);
    return kind
      ? [{ cellIndex, kind, ...getIceFloorMazeCellPosition(board, cellIndex) }]
      : [];
  });
}
