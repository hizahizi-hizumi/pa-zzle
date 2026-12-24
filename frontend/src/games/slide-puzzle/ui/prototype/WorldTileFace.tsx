import type { ReactNode, Ref } from "react";

import type {
  SlidePuzzleBoardSize,
  SlidePuzzleTile,
} from "@/games/slide-puzzle/puzzle/state";
import { WorldPicture } from "@/games/slide-puzzle/ui/prototype/pictures";
import {
  isLineWorld,
  type PictureWorld,
} from "@/games/slide-puzzle/ui/prototype/world";

const numberClassByBoardSize: Record<SlidePuzzleBoardSize, string> = {
  3: "text-[11.5cqw]",
  4: "text-[8.4cqw]",
  5: "text-[6.4cqw]",
};

type WorldTileFaceProps = {
  world: PictureWorld;
  tile: SlidePuzzleTile;
  boardSize: SlidePuzzleBoardSize;
  ref?: Ref<HTMLSpanElement>;
  children?: ReactNode;
};

export function WorldTileFace({
  world,
  tile,
  boardSize,
  ref,
  children,
}: WorldTileFaceProps) {
  const row = Math.floor((tile - 1) / boardSize);
  const column = (tile - 1) % boardSize;
  return (
    <span
      ref={ref}
      className={`absolute inset-[.2cqw] isolate flex items-center justify-center overflow-hidden rounded-[.4cqw] font-sans leading-none font-medium tabular-nums group-active:brightness-92 group-focus-visible:outline-2 group-focus-visible:-outline-offset-2 group-focus-visible:outline-ring ${numberClassByBoardSize[boardSize]}`}
      // 完成の波の間だけ描き方が変わり、面が1px膨らむのを防ぐ。
      style={{
        color: isLineWorld(world) ? "#3d4650" : "#24384f",
        willChange: "transform",
      }}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 size-full"
        viewBox={`${column} ${row} 1 1`}
      >
        <WorldPicture world={world} boardSize={boardSize} />
      </svg>
      <span data-prototype-number className="relative">
        {tile}
      </span>
      {children}
    </span>
  );
}
