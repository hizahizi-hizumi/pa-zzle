import type { CSSProperties } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { useTouchTap } from "@/components/touch-tap";
import {
  type ReflectionInventory,
  type ReflectionPiece,
  reflectionPieces,
} from "@/games/reflection/puzzle/board";
import type { ReflectionSelection } from "@/games/reflection/session/session";
import {
  M,
  FIGURE_WIDTH_PX,
  STOCK_HEIGHT_PX,
  stockPieceSidePx,
} from "@/games/reflection/ui/board/board-geometry";
import {
  filterReflectionCues,
  type ReflectionCue,
} from "@/games/reflection/ui/board/cue";
import { ReflectionCueLayer } from "@/games/reflection/ui/board/ReflectionCueLayer";
import { ReflectionPieceIcon } from "@/games/reflection/ui/board/ReflectionPieceIcon";
import { reflectionPieceLabels } from "@/games/reflection/ui/piece-label";
import { cn } from "@/lib/utils";

type ReflectionStockProps = {
  inventory: ReflectionInventory;
  stock: ReflectionInventory;
  selection: ReflectionSelection | null;
  selectedBoardPiece: ReflectionPiece | null;
  disabled: boolean;
  onSelectStockPiece: (piece: ReflectionPiece) => void;
  cues?: readonly ReflectionCue[];
};

function getStockLength(px: number): string {
  return `calc(var(--reflection-stock-px) * ${px})`;
}

/** 1種類分のピースと数を、はみ出さずに並べられる幅。 */
const pieceKeyWidthPx = {
  roomy: 58,
  crowded: 49,
} as const satisfies Record<keyof typeof stockPieceSidePx, number>;

function getTrayStyle(
  kindCount: number,
  density: keyof typeof stockPieceSidePx,
): CSSProperties {
  // 小さい図でも、隣へはみ出さない限り、絵を見分けられる大きさを残す。
  const smallestPx = `min(0.7px, 100cqw / ${kindCount * pieceKeyWidthPx[density]})`;
  return {
    // 並びが FIGURE_WIDTH_PX × STOCK_HEIGHT_PX のときの px。
    "--reflection-stock-px": `max(${smallestPx}, min(100cqw / ${FIGURE_WIDTH_PX}, 100cqh / ${STOCK_HEIGHT_PX}))`,
  } as CSSProperties;
}

const layoutClassNames = {
  roomy: {
    gap: "gap-[calc(var(--reflection-stock-px)*3)]",
    count: "text-[length:calc(var(--reflection-stock-px)*15)]",
  },
  crowded: {
    gap: "gap-[calc(var(--reflection-stock-px)*2.5)]",
    count: "text-[length:calc(var(--reflection-stock-px)*13)]",
  },
} as const satisfies Record<keyof typeof stockPieceSidePx, unknown>;

/** ピースの絵は一辺の両端に余白を持つので、数との間が開きすぎないよう左右を詰める。 */
const PIECE_SIDE_MARGIN_RATIO = 0.1;

const MAXIMUM_ROOMY_KINDS = 5;

export function listReflectionStockPieces(
  inventory: ReflectionInventory,
): ReflectionPiece[] {
  return reflectionPieces.filter((piece) => inventory[piece] > 0);
}

export function ReflectionStock({
  inventory,
  stock,
  selection,
  selectedBoardPiece,
  disabled,
  onSelectStockPiece,
  cues = [],
}: ReflectionStockProps) {
  const returning = !disabled && selection?.type === "cell";
  const returnTargetPiece = returning ? selectedBoardPiece : null;
  const pieces = listReflectionStockPieces(inventory);
  const density = pieces.length > MAXIMUM_ROOMY_KINDS ? "crowded" : "roomy";
  const pieceSidePx = stockPieceSidePx[density];
  const pieceStyle = {
    width: getStockLength(pieceSidePx),
    height: getStockLength(pieceSidePx),
    marginInline: getStockLength(-pieceSidePx * PIECE_SIDE_MARGIN_RATIO),
  } satisfies CSSProperties;
  const { getTapHandlers } = useTouchTap();

  return (
    <div
      role="group"
      aria-label={
        returning
          ? "ストック（同じ種類を押すと戻す・別の種類を押すと置き換える）"
          : "ストック"
      }
      className="relative size-full [container-type:size]"
    >
      <div
        style={getTrayStyle(pieces.length, density)}
        className="flex size-full justify-center gap-play-pieces"
      >
        {pieces.map(function renderPiece(piece) {
          const remaining = stock[piece];
          const selected =
            selection?.type === "stock" && selection.piece === piece;
          const returnTarget = piece === returnTargetPiece;
          const spent = remaining === 0 && !returnTarget;
          return (
            <button
              key={piece}
              type="button"
              aria-label={`${reflectionPieceLabels[piece]} 残り${remaining}`}
              aria-pressed={selected}
              data-selection-mark={selected ? "" : undefined}
              data-return-target={returnTarget ? "" : undefined}
              disabled={disabled || spent}
              {...getTapHandlers(() => onSelectStockPiece(piece))}
              className={cn(
                "relative flex min-w-0 max-w-[calc(var(--reflection-stock-px)*82)] flex-1 touch-manipulation pr-[calc(var(--reflection-stock-px)*4)] select-none items-center justify-center outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-play-given",
                M !== "now"
                  ? cn(
                      "transition-[scale] duration-200",
                      selected && "scale-[1.35]",
                    )
                  : spent
                    ? playPartStyles.slot
                    : selected
                      ? playPartStyles.selectedFace
                      : returnTarget
                        ? playPartStyles.relatedFace
                        : cn(playPartStyles.touch, playPartStyles.touchHover),
                layoutClassNames[density].gap,
              )}
            >
              <ReflectionCueLayer
                cues={filterReflectionCues(cues, { type: "stock", piece })}
                place="stock"
              />
              <span className="shrink-0" style={pieceStyle}>
                <ReflectionPieceIcon
                  piece={piece}
                  place={{ type: "stock", density }}
                  spent={spent}
                />
              </span>
              <span
                className={cn(
                  "relative w-[1.25em] text-center leading-none whitespace-nowrap",
                  spent ? playPartStyles.done : playPartStyles.given,
                  layoutClassNames[density].count,
                )}
              >
                ×{remaining}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
