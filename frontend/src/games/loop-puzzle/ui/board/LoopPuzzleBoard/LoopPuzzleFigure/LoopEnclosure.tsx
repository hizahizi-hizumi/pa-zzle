import {
  playLargeDigitClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  type BoardPoint,
  getCellCenter,
  getDotPoint,
  getEdgeCenter,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import {
  createEnclosurePath,
  type LoopTrace,
} from "@/games/loop-puzzle/ui/board/loop-geometry";
import { loopClearParts } from "@/games/loop-puzzle/ui/board/play-loop-clear";
import { cn } from "@/lib/utils";

type LoopEnclosureProps = {
  board: LoopPuzzleBoard;
  loop: LoopTrace;
  clipId: string;
  clueFontSize: number;
  /** 数字の高さの中央をマスの中央に合わせるための、下へのずらし。 */
  clueBaselineShift: number;
};

/** 済んだ手がかりが、囲った形より目立たないよう、白ではなく背景の色で抜く。 */
const enclosedClueClassName = cn(
  playPartStyles.given,
  playLargeDigitClassNames.given,
  "fill-play-ground",
);

function getDistance(one: BoardPoint, other: BoardPoint): number {
  return Math.hypot(one.x - other.x, one.y - other.y);
}

/** 輪の中を、引いた線と同じ色で塗る。最後に変えた線の所から広がり、着いた所から数字が抜いた色に替わる。 */
export function LoopEnclosure({
  board,
  loop,
  clipId,
  clueFontSize,
  clueBaselineShift,
}: LoopEnclosureProps) {
  const closedPoint = getEdgeCenter(board, loop.edges[0] ?? 0);
  const reach = Math.max(
    ...loop.dots.map((dot) =>
      getDistance(closedPoint, getDotPoint(board, dot)),
    ),
  );
  return (
    <>
      <clipPath id={clipId}>
        <path d={createEnclosurePath(board, loop)} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <circle
          {...{ [loopClearParts.enclosure]: "" }}
          cx={closedPoint.x}
          cy={closedPoint.y}
          r={reach}
          className="origin-center fill-play-own [transform-box:fill-box]"
        />
        {board.clues.map(function renderEnclosedClue(clue, cell) {
          if (clue === null) {
            return null;
          }
          const center = getCellCenter(board, cell);
          return (
            <text
              // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号が数字の識別になる。
              key={cell}
              {...{
                // 輪の外の数字も描き、切り抜きで隠す。隠れた数字を待って演出が延びないよう、1 で止める。
                [loopClearParts.clue]: Math.min(
                  getDistance(closedPoint, center) / reach,
                  1,
                ),
              }}
              x={center.x}
              y={center.y + clueBaselineShift}
              textAnchor="middle"
              fontSize={clueFontSize}
              className={enclosedClueClassName}
            >
              {clue}
            </text>
          );
        })}
      </g>
    </>
  );
}
