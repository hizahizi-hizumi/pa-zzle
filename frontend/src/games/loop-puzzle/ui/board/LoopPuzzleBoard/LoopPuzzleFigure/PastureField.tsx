import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import {
  BOARD_CORNER_RADIUS,
  getBoardFrame,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import { vary } from "@/games/loop-puzzle/ui/board/vary";

type PastureFieldProps = {
  board: LoopPuzzleBoard;
  clipId: string;
};

const TUFTS_PER_CELL = 2;
/** 草の束を、杭と柵の足元から離しておく幅。 */
const TUFT_CELL_INSET = 0.24;
const TUFT_SWAY = 0.7;
/** 奥の柵の影と手前の柵の板に隠れない、マスの上端から見た草の根元の範囲。 */
const TUFT_TOP = 0.42;
const TUFT_BOTTOM = 0.76;

/** 根元を原点とした、3本の草。 */
const TUFT_PATH = "M-.05 0L-.075 -.07M0 0V-.095M.05 0L.075 -.07";

/** 1列おきに刈った向きの違う、盤の草地。数字のあるマスには草の束を描かない。 */
export function PastureField({ board, clipId }: PastureFieldProps) {
  const frame = getBoardFrame(board);
  return (
    <>
      <clipPath id={clipId}>
        <rect {...frame} rx={BOARD_CORNER_RADIUS} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <rect {...frame} className="fill-(--pasture-field)" />
        {Array.from({ length: Math.floor(board.columns / 2) }, (_, order) => (
          <rect
            // biome-ignore lint/suspicious/noArrayIndexKey: 列の番号が識別になる。
            key={order}
            x={order * 2 + 1}
            y={frame.y}
            width={1}
            height={frame.height}
            className="fill-(--pasture-field-stripe)"
          />
        ))}
        {board.clues.flatMap(function renderTufts(clue, cell) {
          if (clue !== null) {
            return [];
          }
          const reach = 1 - TUFT_CELL_INSET * 2;
          return Array.from({ length: TUFTS_PER_CELL }, (_, order) => {
            const seed = cell * TUFTS_PER_CELL + order;
            const x =
              (cell % board.columns) +
              TUFT_CELL_INSET +
              // 束どうしが重ならないよう、マスの左と右に分ける。
              ((order + vary(seed, 4) * TUFT_SWAY) / TUFTS_PER_CELL) * reach;
            const y =
              Math.floor(cell / board.columns) +
              TUFT_TOP +
              vary(seed, 5) * (TUFT_BOTTOM - TUFT_TOP);
            return (
              <path
                key={seed}
                d={TUFT_PATH}
                transform={`translate(${x.toFixed(3)} ${y.toFixed(3)})`}
                strokeWidth={0.026}
                strokeLinecap="round"
                className="fill-none stroke-(--pasture-field-tuft)"
              />
            );
          });
        })}
      </g>
    </>
  );
}
