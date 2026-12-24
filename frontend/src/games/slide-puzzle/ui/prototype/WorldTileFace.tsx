import type { CSSProperties, ReactNode, Ref } from "react";

import type {
  SlidePuzzleBoardSize,
  SlidePuzzleTile,
} from "@/games/slide-puzzle/puzzle/state";
import {
  CirclePicture,
  SkyPicture,
} from "@/games/slide-puzzle/ui/prototype/pictures";
import type { World } from "@/games/slide-puzzle/ui/prototype/world";

type TileWorld = Exclude<World, "current">;

const serif =
  '"Times New Roman", "Hiragino Mincho ProN", "Noto Serif JP", serif';
const sans = "system-ui, sans-serif";
const rounded = `ui-rounded, "Hiragino Maru Gothic ProN", ${sans}`;

const fontScaleByBoardSize: Record<SlidePuzzleBoardSize, number> = {
  3: 12.5,
  4: 9.6,
  5: 6.4,
};

const faceStyles: Record<TileWorld, CSSProperties> = {
  toy: {
    fontFamily: rounded,
    fontWeight: 700,
    borderRadius: "1.6cqw",
    color: "#24456a",
    background: "#fff7e6",
    boxShadow: "inset 0 -.8cqw 0 #e3d2ab, 0 .3cqw .5cqw rgb(0 0 0 / .35)",
  },
  line: {
    fontFamily: sans,
    fontWeight: 500,
    borderRadius: ".5cqw",
    color: "#3d4650",
    boxShadow: "inset 0 -.3cqw 0 #e4ddcf, 0 .2cqw .5cqw rgb(60 45 25 / .4)",
  },
  sky: {
    fontFamily: sans,
    fontWeight: 500,
    borderRadius: ".4cqw",
    color: "#24384f",
    boxShadow: "inset 0 0 0 .2cqw rgb(255 255 255 / .55)",
  },
  hai: {
    fontFamily: serif,
    fontWeight: 700,
    borderRadius: "1.2cqw",
    color: "#2b2b2b",
    paddingBottom: "1.4cqw",
    background: "#fbf7ea",
    boxShadow:
      "inset 0 -1.1cqw 0 #3a8562, inset 0 -1.6cqw 0 #e0d6ba, 0 .4cqw .6cqw rgb(20 10 5 / .4)",
  },
  urushi: {
    fontFamily: serif,
    fontWeight: 700,
    borderRadius: ".8cqw",
    color: "#dcb765",
    background: "linear-gradient(165deg, #3a3432, #221d1c 45%)",
    boxShadow: "inset 0 .2cqw 0 rgb(255 255 255 / .22)",
  },
};

type WorldTileFaceProps = {
  world: TileWorld;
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
  const side = 100 / boardSize;
  const { boxShadow } = faceStyles[world];
  const hasPicture = world === "line" || world === "sky";
  return (
    <span
      ref={ref}
      className="absolute inset-[.25cqw] isolate flex items-center justify-center overflow-hidden leading-none tabular-nums group-active:brightness-(--pressed-brightness) group-focus-visible:outline-2 group-focus-visible:outline-ring"
      style={
        {
          fontSize: `${fontScaleByBoardSize[boardSize]}cqw`,
          ...faceStyles[world],
          "--pressed-brightness": world === "urushi" ? 1.5 : 0.92,
          // 完成の波の間だけ描き方が変わり、面が1px膨らむのを防ぐ。
          willChange: "transform",
        } as CSSProperties
      }
    >
      {hasPicture ? (
        <>
          <svg
            aria-hidden="true"
            className="absolute inset-0 size-full"
            viewBox={`${column * side} ${row * side} ${side} ${side}`}
          >
            {world === "line" ? (
              <CirclePicture boardSize={boardSize} />
            ) : (
              <SkyPicture boardSize={boardSize} />
            )}
          </svg>
          {/* 絵が縁の線を覆うので、絵の上に描き直す。 */}
          <span
            className="absolute inset-0 rounded-[inherit]"
            style={{ boxShadow }}
          />
        </>
      ) : null}
      <span className="relative">{tile}</span>
      {children}
    </span>
  );
}
