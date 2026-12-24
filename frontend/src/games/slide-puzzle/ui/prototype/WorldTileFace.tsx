import type { CSSProperties, ReactNode, Ref } from "react";

import type {
  SlidePuzzleBoardSize,
  SlidePuzzleTile,
} from "@/games/slide-puzzle/puzzle/state";
import {
  LemonPicture,
  RoseWindowPicture,
} from "@/games/slide-puzzle/ui/prototype/pictures";
import type { World } from "@/games/slide-puzzle/ui/prototype/world";

type TileWorld = Exclude<World, "current">;

const serif =
  '"Times New Roman", "Hiragino Mincho ProN", "Noto Serif JP", serif';
const rounded =
  'ui-rounded, "Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif';

const fontScaleByBoardSize: Record<SlidePuzzleBoardSize, number> = {
  3: 14,
  4: 10.6,
  5: 8.6,
};

function getFaceStyle(
  world: TileWorld,
  row: number,
  column: number,
): CSSProperties {
  switch (world) {
    case "toy": {
      const light = (row + column) % 2 === 0;
      return {
        fontFamily: rounded,
        fontWeight: 800,
        borderRadius: "1.6cqw",
        color: light ? "#24456a" : "#fff8e8",
        background: light
          ? "linear-gradient(#fffaf0, #f6ead0)"
          : "linear-gradient(#f4806b, #e4604b)",
        boxShadow: `inset 0 .5cqw 0 rgb(255 255 255 / ${light ? 1 : 0.35}), inset 0 -.8cqw 0 ${light ? "#dccba6" : "#b9422f"}, 0 .4cqw .6cqw rgb(0 0 0 / .4)`,
      };
    }
    case "lock":
      return {
        fontFamily: "system-ui, sans-serif",
        fontWeight: 700,
        borderRadius: ".7cqw",
        color: "#4b3310",
        textShadow: "0 .3cqw 0 rgb(255 240 190 / .75)",
        background: [
          "repeating-linear-gradient(0deg, rgb(255 255 255 / .07) 0 1px, transparent 1px 3px)",
          "linear-gradient(155deg, #efd693, #d2a751 50%, #b98a3b)",
        ].join(","),
        boxShadow:
          "inset 0 0 0 .3cqw rgb(255 238 185 / .55), inset 0 -.6cqw 0 #8f6726, 0 .4cqw .8cqw rgb(0 0 0 / .5)",
      };
    case "picture":
      return {
        fontFamily: serif,
        fontWeight: 700,
        borderRadius: ".5cqw",
        color: "#1c355e",
        boxShadow:
          "inset 0 0 .8cqw rgb(120 105 80 / .45), inset 0 .3cqw 0 #fff, 0 .3cqw .7cqw rgb(60 45 25 / .5)",
      };
    case "glass":
      return {
        fontFamily: serif,
        fontWeight: 700,
        borderRadius: ".3cqw",
        color: "#2d2b34",
        boxShadow:
          "inset 0 0 0 .4cqw #3b3942, inset 0 0 0 .6cqw rgb(255 255 255 / .35)",
      };
    case "hai":
      return {
        fontFamily: serif,
        fontWeight: 700,
        borderRadius: "1.2cqw",
        color: ["#b3261e", "#1f6b46", "#22407a", "#8a4b12", "#6b3580"][row],
        textShadow: "0 .2cqw 0 #fff",
        paddingBottom: "1.4cqw",
        background: "linear-gradient(#fffdf5, #f4ecd6)",
        boxShadow:
          "inset 0 .4cqw 0 #fff, inset 0 -1.1cqw 0 #2f7f5c, inset 0 -1.7cqw 0 #ded2b2, 0 .5cqw .8cqw rgb(40 10 5 / .5)",
      };
  }
}

export function WorldTileFace({
  world,
  tile,
  boardSize,
  ref,
  children,
}: {
  world: TileWorld;
  tile: SlidePuzzleTile;
  boardSize: SlidePuzzleBoardSize;
  ref?: Ref<HTMLSpanElement>;
  children?: ReactNode;
}) {
  const row = Math.floor((tile - 1) / boardSize);
  const column = (tile - 1) % boardSize;
  const side = 100 / boardSize;
  const hasPicture = world === "picture" || world === "glass";
  const { boxShadow, ...faceStyle } = getFaceStyle(world, row, column);
  return (
    <span
      ref={ref}
      className="absolute inset-[.25cqw] isolate flex items-center justify-center overflow-hidden leading-none tabular-nums group-active:brightness-95 group-focus-visible:outline-2 group-focus-visible:outline-ring"
      style={{
        fontSize: `${fontScaleByBoardSize[boardSize] * (world === "glass" ? 0.8 : 1)}cqw`,
        ...faceStyle,
        boxShadow,
      }}
    >
      {hasPicture ? (
        <svg
          aria-hidden="true"
          className="absolute inset-0 -z-10 size-full"
          viewBox={`${column * side} ${row * side} ${side} ${side}`}
        >
          {world === "picture" ? <LemonPicture /> : <RoseWindowPicture />}
        </svg>
      ) : null}
      {hasPicture ? (
        // 絵が縁の線と影を覆うので、絵の上に描き直す。
        <span
          className="absolute inset-0 rounded-[inherit]"
          style={{ boxShadow }}
        />
      ) : null}
      {world === "picture" ? (
        <span
          className="absolute size-[78%]"
          style={{
            background:
              "radial-gradient(closest-side, rgb(253 251 243 / .94) 52%, transparent)",
          }}
        />
      ) : null}
      {world === "glass" ? (
        <span
          className="absolute size-[52%] rounded-full"
          style={{
            background: "rgb(255 253 244 / .9)",
            boxShadow: "0 0 0 .55cqw #3b3942",
          }}
        />
      ) : null}
      {world === "lock"
        ? [
            "top-[8%] left-[8%]",
            "top-[8%] right-[8%]",
            "bottom-[10%] left-[8%]",
            "bottom-[10%] right-[8%]",
          ].map((corner) => (
            <span
              key={corner}
              className={`absolute size-[8%] rounded-full ${corner}`}
              style={{
                background:
                  "radial-gradient(circle at 35% 30%, #fbe9b8, #8f6726)",
              }}
            />
          ))
        : null}
      <span
        className="relative"
        style={
          world === "picture"
            ? {
                WebkitTextStroke: ".8cqw #fdfbf3",
                paintOrder: "stroke fill",
              }
            : undefined
        }
      >
        {tile}
      </span>
      {children}
    </span>
  );
}
