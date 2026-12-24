import type { ReactNode, Ref } from "react";

import type {
  SlidePuzzleBoardSize,
  SlidePuzzleTile,
} from "@/games/slide-puzzle/puzzle/state";
import { WorldTileFace } from "@/games/slide-puzzle/ui/prototype/WorldTileFace";
import { useWorld } from "@/games/slide-puzzle/ui/prototype/world";

/** 数字はタイル幅の約 3 分の 1 にする。`cqw` は盤面の container を基準にする。 */
const tileNumberClassByBoardSize: Record<SlidePuzzleBoardSize, string> = {
  3: "text-[10.6cqw]",
  4: "text-[8cqw]",
  5: "text-[6.4cqw]",
};

type SlidePuzzleTileFaceProps = {
  tile: SlidePuzzleTile;
  boardSize: SlidePuzzleBoardSize;
  ref?: Ref<HTMLSpanElement>;
  children?: ReactNode;
};

export function SlidePuzzleTileFace({
  tile,
  boardSize,
  ref,
  children,
}: SlidePuzzleTileFaceProps) {
  const world = useWorld();
  if (world !== "current") {
    return (
      <WorldTileFace world={world} tile={tile} boardSize={boardSize} ref={ref}>
        {children}
      </WorldTileFace>
    );
  }
  return (
    <span
      ref={ref}
      className={`relative flex size-full items-center justify-center rounded-[1.6cqw] border border-border bg-card font-sans ${tileNumberClassByBoardSize[boardSize]} leading-none font-semibold text-card-foreground tabular-nums shadow-raised transition-colors duration-(--duration-fast) group-active:bg-accent group-focus-visible:ring-2 group-focus-visible:ring-ring`}
    >
      {tile}
      {children}
    </span>
  );
}
