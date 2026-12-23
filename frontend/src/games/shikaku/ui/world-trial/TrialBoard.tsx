import { useLayoutEffect, useRef } from "react";

import {
  getShikakuCellPosition,
  listShikakuRectangleCellIndices,
  type ShikakuBoard,
  type ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import type { ShikakuDrawnRectangle } from "@/games/shikaku/puzzle/wrapping";
import {
  getRectangleBoxStyle,
  getRectangleViewBox,
} from "@/games/shikaku/ui/board/board-geometry";
import type {
  ClueStyle,
  TrialWorld,
} from "@/games/shikaku/ui/world-trial/trial-world";
import { prefersReducedMotion } from "@/lib/motion";

function TrialClues({
  board,
  area,
  clue,
}: {
  board: ShikakuBoard;
  area: ShikakuRectangle;
  clue: ClueStyle;
}) {
  return (
    <g
      className="font-bold font-sans"
      fontSize={56}
      textAnchor="middle"
      fill={clue.fill}
      stroke={clue.halo ?? "none"}
      strokeWidth={14}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {listShikakuRectangleCellIndices(board, area).map((cellIndex) => {
        const value = board.clues[cellIndex] ?? null;
        const { row, column } = getShikakuCellPosition(board, cellIndex);
        return (
          value !== null && (
            <text
              key={cellIndex}
              x={column * 100 + 50}
              y={row * 100 + 50}
              dy="0.36em"
            >
              {value}
            </text>
          )
        );
      })}
    </g>
  );
}

export function TrialGround({
  board,
  world,
}: {
  board: ShikakuBoard;
  world: TrialWorld;
}) {
  const { rows, columns } = board;
  return (
    <>
      <svg aria-hidden="true" className="absolute size-0">
        <defs>
          <world.Defs />
        </defs>
      </svg>
      <svg
        aria-hidden="true"
        className="absolute inset-0 block size-full"
        viewBox={`0 0 ${columns * 100} ${rows * 100}`}
        preserveAspectRatio="none"
      >
        <world.Ground board={board} />
        <TrialClues
          board={board}
          area={{ top: 0, left: 0, height: rows, width: columns }}
          clue={world.clue.ground}
        />
      </svg>
    </>
  );
}

export function TrialPiece({
  board,
  world,
  rectangle,
  entering,
  faded,
  clearStep,
}: {
  board: ShikakuBoard;
  world: TrialWorld;
  rectangle: ShikakuDrawnRectangle;
  entering: boolean;
  faded: boolean;
  clearStep: number | null;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const enteringRef = useRef(entering);
  useLayoutEffect(() => {
    if (enteringRef.current && ref.current && !prefersReducedMotion()) {
      enteringRef.current = false;
      world.enter(ref.current, rectangle);
    }
  }, [world, rectangle]);
  const violated = rectangle.wrapIndex === null;

  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-clear-part="piece"
      data-clear-step={clearStep ?? undefined}
      className="pointer-events-none absolute"
      style={getRectangleBoxStyle(board, rectangle)}
    >
      <svg
        aria-hidden="true"
        className="block size-full overflow-visible"
        viewBox={getRectangleViewBox(rectangle)}
        preserveAspectRatio="none"
      >
        <g opacity={faded ? 0.35 : 1}>
          {rectangle.wrapIndex === null ? (
            <world.Violated board={board} rectangle={rectangle} />
          ) : (
            <world.Piece
              board={board}
              rectangle={rectangle}
              kind={rectangle.wrapIndex % 6}
            />
          )}
        </g>
        {/* 薄くした四角の下には地が透けるので、数字は地の色のまま濃く残す。 */}
        <TrialClues
          board={board}
          area={rectangle}
          clue={world.clue[faded ? "ground" : violated ? "violated" : "piece"]}
        />
        <rect
          data-clear-part="glint"
          data-clear-step={clearStep ?? undefined}
          x={rectangle.left * 100 + 8}
          y={rectangle.top * 100 + 8}
          width={rectangle.width * 100 - 16}
          height={rectangle.height * 100 - 16}
          fill="#fff"
          opacity={0}
        />
      </svg>
    </span>
  );
}

export function TrialFinish({
  board,
  world,
}: {
  board: ShikakuBoard;
  world: TrialWorld;
}) {
  const { rows, columns } = board;
  return (
    <span
      aria-hidden="true"
      data-clear-part="box"
      className="pointer-events-none absolute inset-0"
    >
      {world.Finish && (
        <svg
          aria-hidden="true"
          className="absolute inset-0 block size-full"
          viewBox={`0 0 ${columns * 100} ${rows * 100}`}
          preserveAspectRatio="none"
        >
          <world.Finish board={board} />
          <TrialClues
            board={board}
            area={{ top: 0, left: 0, height: rows, width: columns }}
            clue={world.clue.piece}
          />
        </svg>
      )}
      <span className="absolute -inset-2.5 border-10" style={world.finishRim} />
    </span>
  );
}
