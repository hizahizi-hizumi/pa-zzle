import { type CSSProperties, useLayoutEffect, useRef } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { PipePuzzleOperation } from "@/games/pipe-puzzle/play/operation";
import {
  getPipePuzzleSourceCell,
  type PipePuzzleBoard,
  type PipePuzzleBoardState,
} from "@/games/pipe-puzzle/puzzle/board";
import { animateBlockedPipe } from "@/games/pipe-puzzle/ui/board/blocked-pipe-animation";
import { LockMark } from "@/games/pipe-puzzle/ui/board/LockMark";
import { TurningPipe } from "@/games/pipe-puzzle/ui/board/PipePuzzleFigure/TurningPipe";
import {
  createGridPath,
  getCellCenter,
} from "@/games/pipe-puzzle/ui/board/pipe-geometry";
import { PIPE_TURN_MS } from "@/games/pipe-puzzle/ui/board/pipe-timing";
import { SourceMark } from "@/games/pipe-puzzle/ui/board/SourceMark";

type PipePuzzleFigureProps = {
  board: PipePuzzleBoard;
  boardState: PipePuzzleBoardState;
  wateredCells: readonly boolean[];
  solved?: boolean;
  operation: PipePuzzleOperation | null;
};

/** 盤の絵をすべて1枚に描く。押す所は、この上に重ねたボタンが受ける。 */
export function PipePuzzleFigure({
  board,
  boardState: { turns, locks },
  wateredCells,
  solved = false,
  operation,
}: PipePuzzleFigureProps) {
  const figureRef = useRef<SVGSVGElement>(null);
  // 動きを流し終えた操作。読み込み直した直後に復元した操作では流さない。
  const animatedOperationIdRef = useRef(operation?.id ?? null);
  const blockedAnimationsRef = useRef<readonly Animation[]>([]);

  useLayoutEffect(() => {
    if (!operation || animatedOperationIdRef.current === operation.id) {
      return;
    }
    animatedOperationIdRef.current = operation.id;
    for (const animation of blockedAnimationsRef.current) {
      animation.cancel();
    }
    blockedAnimationsRef.current =
      operation.kind === "blocked"
        ? animateBlockedPipe(
            figureRef.current?.querySelector(
              `[data-pipe="${operation.cellIndex}"]`,
            ),
            figureRef.current?.querySelector(
              `[data-lock="${operation.cellIndex}"]`,
            ),
          )
        : [];
  }, [operation]);

  function placeAtCell(cellIndex: number): string {
    const { x, y } = getCellCenter(board, cellIndex);
    return `translate(${x} ${y})`;
  }

  return (
    <svg
      ref={figureRef}
      viewBox={`0 0 ${board.columns} ${board.rows}`}
      aria-hidden="true"
      // 盤の端を向いた口が、外枠の線を外側の半分まで覆うよう、はみ出した分も見せる。
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
      style={{ "--pipe-turn-duration": `${PIPE_TURN_MS}ms` } as CSSProperties}
    >
      <path d={createGridPath(board)} className={playPartStyles.rule} />
      {locks.map(
        (locked, cellIndex) =>
          locked && (
            <g
              // biome-ignore lint/suspicious/noArrayIndexKey: マスは入れ替わらない。
              key={cellIndex}
              transform={placeAtCell(cellIndex)}
              data-lock={cellIndex}
              // 遊ぶ人が探す印なので、目立たせない play-wall ではなく、濃い側の背景でも見つかる線の色で塗る。
              className="text-play-line"
            >
              <LockMark />
            </g>
          ),
      )}
      {board.pipes.map((kind, cellIndex) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: マスは入れ替わらない。
        <g key={cellIndex} transform={placeAtCell(cellIndex)}>
          <g data-pipe={cellIndex}>
            <TurningPipe
              kind={kind}
              turn={turns[cellIndex] ?? 0}
              watered={wateredCells[cellIndex] === true}
              colorsAfterTurn={solved}
            />
          </g>
        </g>
      ))}
      <g transform={placeAtCell(getPipePuzzleSourceCell(board))}>
        <SourceMark />
      </g>
    </svg>
  );
}
