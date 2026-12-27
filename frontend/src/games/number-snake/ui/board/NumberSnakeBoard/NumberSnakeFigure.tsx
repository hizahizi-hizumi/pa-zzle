import { useId } from "react";

import { playFigureProportions } from "@/components/play-figure-proportions";
import {
  isNumberSnakeGivenCell,
  type NumberSnakeBoard,
  type NumberSnakeNumbers,
} from "@/games/number-snake/puzzle/board";
import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import {
  getShapeCellCenter,
  SHAPE_CELL_SIZE,
} from "@/games/number-snake/ui/board/board-geometry";
import type { CompletedSnake } from "@/games/number-snake/ui/board/NumberSnakeBoard/completed-snake";
import { NumberSnakeBead } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeBead";
import { NumberSnakeBeadOutline } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeBeadOutline";
import { NumberSnakeCompletedBody } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeCompletedBody";
import {
  listNumberBeads,
  type NumberBead,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/number-beads";

type NumberSnakeFigureProps = {
  board: NumberSnakeBoard;
  numbers: NumberSnakeNumbers;
  links: readonly NumberSnakeLink[];
  separatedCells: ReadonlySet<number>;
  nearestToSelectedCells: ReadonlySet<number>;
  /** 1から最後の数字までつながるまでは `null`。 */
  completedSnake: CompletedSnake | null;
};

const LINK_WIDTH = playFigureProportions.drawnLineWidth * SHAPE_CELL_SIZE;

/** 大きくした数字を囲む輪の、丸の縁から外側の端まで。隣どうしを囲んでも触れない太さにする。 */
const EMPHASIS_RING_REACH = 7.5;

/** 輪と丸の間の、つなぐ線も通さないすき間。 */
const EMPHASIS_GAP = 4.5;

/** 数字の下に敷く、丸とつなぐ線。1から最後の数字までつながると、1匹の蛇になる。 */
export function NumberSnakeFigure({
  board,
  numbers,
  links,
  separatedCells,
  nearestToSelectedCells,
  completedSnake,
}: NumberSnakeFigureProps) {
  const { size } = board;
  const shapeSize = size * SHAPE_CELL_SIZE;
  const beads = listNumberBeads(size, numbers, links);

  const gapMaskId = `number-snake-gap-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const gapMaskArea = {
    x: -SHAPE_CELL_SIZE,
    y: -SHAPE_CELL_SIZE,
    width: shapeSize + SHAPE_CELL_SIZE * 2,
    height: shapeSize + SHAPE_CELL_SIZE * 2,
  };

  function renderEmphasisOutlines(color: string, width: number) {
    return beads.map((bead) => {
      const nearestToSelected = nearestToSelectedCells.has(bead.cellIndex);
      const given = isNumberSnakeGivenCell(board, bead.cellIndex);
      return (
        <NumberSnakeBeadOutline
          key={`${bead.number}:${bead.cellIndex}`}
          bead={bead}
          nearestToSelected={nearestToSelected}
          // 離れて赤い線で囲んだ数字には、輪を重ねない。
          outlined={
            nearestToSelected && !(given && separatedCells.has(bead.cellIndex))
          }
          color={color}
          width={width}
        />
      );
    });
  }

  function renderBead(bead: NumberBead) {
    return (
      <NumberSnakeBead
        key={`${bead.number}:${bead.cellIndex}`}
        bead={bead}
        given={isNumberSnakeGivenCell(board, bead.cellIndex)}
        separated={separatedCells.has(bead.cellIndex)}
        nearestToSelected={nearestToSelectedCells.has(bead.cellIndex)}
        completed={completedSnake !== null}
      />
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${shapeSize} ${shapeSize}`}
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
      fill="none"
    >
      {/* 盤面の背景が場所で色を変えるので、すき間は背景の色で塗らずに抜く。 */}
      <mask id={gapMaskId} maskUnits="userSpaceOnUse" {...gapMaskArea}>
        <rect {...gapMaskArea} fill="white" />
        {renderEmphasisOutlines("black", EMPHASIS_GAP)}
      </mask>
      <g mask={`url(#${gapMaskId})`}>
        <g className="stroke-play-fixed" strokeWidth={LINK_WIDTH}>
          {links.map((link) => {
            if (link.state !== "connected") {
              return null;
            }
            const [from, to] = [
              getShapeCellCenter(size, link.cellIndices[0]),
              getShapeCellCenter(size, link.cellIndices[1]),
            ];
            return (
              <path
                key={`${link.number}:${link.cellIndices.join("-")}`}
                data-link={link.number}
                d={`M${from.x} ${from.y}L${to.x} ${to.y}`}
                pathLength={1}
              />
            );
          })}
        </g>
        {renderEmphasisOutlines("var(--play-fixed)", EMPHASIS_RING_REACH)}
      </g>
      {/* 完成した胴は、途中の丸と線を覆い、頭としっぽの下を通る。 */}
      {beads.filter(({ end }) => end === null).map(renderBead)}
      {completedSnake && <NumberSnakeCompletedBody snake={completedSnake} />}
      {beads.filter(({ end }) => end !== null).map(renderBead)}
    </svg>
  );
}
