import type { ReactNode } from "react";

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
import { IceFloorMazeCellFace } from "@/games/ice-floor-maze/ui/board/IceFloorMazeCellFace";
import { IceFloorMazeGround } from "@/games/ice-floor-maze/ui/board/IceFloorMazeTerrain/IceFloorMazeGround";
import { IceFloorMazeRockMass } from "@/games/ice-floor-maze/ui/board/IceFloorMazeTerrain/IceFloorMazeRockMass";
import {
  IceFloorMazeWaterFilter,
  useIceFloorMazeWaterFilterId,
} from "@/games/ice-floor-maze/ui/board/IceFloorMazeWaterFilter";
import { iceFloorMazeClearedAwayProps } from "@/games/ice-floor-maze/ui/board/play-ice-floor-maze-clear";
import { listIceFloorMazeEnclosedOutsideCells } from "@/games/ice-floor-maze/ui/board/terrain-paths";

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
  const waterFilterId = useIceFloorMazeWaterFilterId();
  const enclosedOutside = listIceFloorMazeEnclosedOutsideCells(board);
  // 初期盤面の駒の位置は描かないので、どのマスを渡しても同じ。
  const { cells, blocks } = state ?? createIceFloorMazeInitialState(board, 0);
  const cellFaces = listCellFaces(board, cells);
  // 床で止まった滑りの跡を隠さないため、床を跡より先に描く。
  const floorFaces = cellFaces.filter(({ kind }) => kind === "floor");
  const otherFaces = cellFaces.filter(({ kind }) => kind !== "floor");

  return (
    <g>
      <IceFloorMazeWaterFilter id={waterFilterId} />
      <g {...iceFloorMazeClearedAwayProps}>
        <IceFloorMazeGround board={board} />
        {floorFaces.map(renderCellFace)}
      </g>
      {beneathCellFaces}
      <IceFloorMazeRockMass
        board={board}
        cells={cells}
        enclosedOutside={enclosedOutside}
      />
      <g {...iceFloorMazeClearedAwayProps}>
        {otherFaces.map(renderCellFace)}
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
        <g data-block-shift="">
          <IceFloorMazeCellFace kind="sliding-block" />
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
        <IceFloorMazeCellFace
          kind={kind}
          waterFilterId={waterFilterId}
          cellIndex={cellIndex}
        />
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
