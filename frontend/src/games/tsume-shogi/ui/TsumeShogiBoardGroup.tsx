import type { CSSProperties, ReactNode } from "react";

import { TsumeShogiPieceBox } from "@/games/tsume-shogi/ui/TsumeShogiPieceBox";

export const tsumeShogiBoardFrameStyle = {
  "--board-gutter": "clamp(4px, calc(4px + (100cqw - 320px) / 35), 6px)",
  "--board-frame": "clamp(12px, calc(12px + (100cqw - 320px) / 35), 14px)",
  "--board-thickness": "clamp(5px, calc(5px + (100cqw - 320px) / 40), 8px)",
  "--piece-box-height": "1.5rem",
  "--komadai-height": "3.75rem",
  "--komadai-gap": "10px",
} as CSSProperties;

const tsumeShogiBoardGroupSizeStyle = {
  ...tsumeShogiBoardFrameStyle,
  "--board-chrome":
    "calc(var(--board-thickness) + var(--piece-box-height) + var(--komadai-height) + 1.25rem + 3 * 0.25rem)",
  // 盤以外の欄と縁を除いた高さから、実物の升の縦横比を崩さず収まる幅を求める。
  "--board-width":
    "min(calc(100cqw - 2 * var(--board-gutter)), calc((100cqh - var(--board-chrome) - 2 * var(--board-frame)) * 352 / 386 + 2 * var(--board-frame)), 40rem)",
} as CSSProperties;

type TsumeShogiBoardGroupProps = {
  board: ReactNode;
  hand: ReactNode;
  status: ReactNode;
  context?: "play" | "tutorial";
};

export function TsumeShogiBoardGroup({
  board,
  hand,
  status,
  context = "play",
}: TsumeShogiBoardGroupProps) {
  return (
    <div
      className="flex w-(--board-width) flex-col gap-1"
      style={
        context === "tutorial"
          ? ({
              ...tsumeShogiBoardGroupSizeStyle,
              "--board-gutter": "0px",
            } as CSSProperties)
          : tsumeShogiBoardGroupSizeStyle
      }
    >
      <div className="h-(--piece-box-height)">
        <TsumeShogiPieceBox />
      </div>
      <div className="relative h-[calc((var(--board-width)-2*var(--board-frame))*386/352+2*var(--board-frame)+var(--board-thickness))]">
        {board}
      </div>
      <div className="h-(--komadai-height)">{hand}</div>
      <div className="relative h-5">{status}</div>
    </div>
  );
}
