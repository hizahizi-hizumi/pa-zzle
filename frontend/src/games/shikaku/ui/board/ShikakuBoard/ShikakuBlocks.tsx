import type { ShikakuCellPosition } from "@/games/shikaku/puzzle/board";
import { CELL_UNIT } from "@/games/shikaku/ui/board/board-geometry";

type ShikakuBlocksProps = {
  cells: readonly ShikakuCellPosition[];
  tone: "chocolate" | "violated";
};

const GROOVE_HALF_WIDTH = 2.5;
const BEVEL_WIDTH = 10;
const OUTER = CELL_UNIT - GROOVE_HALF_WIDTH * 2;
const FACE = OUTER - BEVEL_WIDTH * 2;

const facetClassNames = {
  chocolate: {
    top: "fill-(--chocolate-block-top)",
    left: "fill-(--chocolate-block-left)",
    right: "fill-(--chocolate-block-right)",
    bottom: "fill-(--chocolate-block-bottom)",
    face: "fill-(--chocolate-block-face)",
  },
  violated: {
    top: "fill-(--chocolate-violated-top)",
    left: "fill-(--chocolate-violated-left)",
    right: "fill-(--chocolate-violated-right)",
    bottom: "fill-(--chocolate-violated-bottom)",
    face: "fill-(--chocolate-violated-face)",
  },
} as const satisfies Record<ShikakuBlocksProps["tone"], Record<string, string>>;

/** かけらの左上の角から始めて、1つの面を一周する。 */
const facetOutlines = {
  top: `h${OUTER}l${-BEVEL_WIDTH} ${BEVEL_WIDTH}h${-FACE}z`,
  left: `v${OUTER}l${BEVEL_WIDTH} ${-BEVEL_WIDTH}v${-FACE}z`,
  right: `m${OUTER} 0v${OUTER}l${-BEVEL_WIDTH} ${-BEVEL_WIDTH}v${-FACE}z`,
  bottom: `m0 ${OUTER}h${OUTER}l${-BEVEL_WIDTH} ${-BEVEL_WIDTH}h${-FACE}z`,
  face: `m${BEVEL_WIDTH} ${BEVEL_WIDTH}h${FACE}v${FACE}h${-FACE}z`,
} as const;

const facets = Object.entries(facetOutlines) as [
  keyof typeof facetOutlines,
  string,
][];

/** 溝で仕切られたかけら。面取りの4つの面と上の面を、面ごとに1本のパスにまとめて描く。 */
export function ShikakuBlocks({ cells, tone }: ShikakuBlocksProps) {
  return facets.map(([facet, outline]) => (
    <path
      key={facet}
      className={facetClassNames[tone][facet]}
      d={cells
        .map(
          ({ row, column }) =>
            `M${column * CELL_UNIT + GROOVE_HALF_WIDTH} ${row * CELL_UNIT + GROOVE_HALF_WIDTH}${outline}`,
        )
        .join("")}
    />
  ));
}
