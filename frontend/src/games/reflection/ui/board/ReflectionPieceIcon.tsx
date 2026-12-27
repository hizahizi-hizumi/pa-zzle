import { type ReactNode, useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import type { ReflectionPiece } from "@/games/reflection/puzzle/board";
import {
  M,
  getReflectionCellPx,
  stockPieceSidePx,
} from "@/games/reflection/ui/board/board-geometry";
import { cn } from "@/lib/utils";

export type ReflectionPiecePlace =
  | { type: "cell"; boardSize: number }
  | { type: "stock"; density: keyof typeof stockPieceSidePx };

type ReflectionPieceIconProps = {
  piece: ReflectionPiece;
  place: ReflectionPiecePlace;
  spent?: boolean;
  appearing?: boolean;
};

const appearingClassName =
  "animate-in fade-in-0 zoom-in-125 duration-(--duration-normal) motion-reduce:animate-none";

const MIRROR_THICKNESS = M === "now" ? 0.17 : 0.11;
const MIRROR_MINIMUM_THICKNESS_PX = M === "now" ? 5.4 : 3;
const REFLECTOR_SIDE = M === "now" ? 0.6 : 0.46;
const BLACK_HOLE_RADIUS = M === "now" ? 0.32 : 0.22;
const SMALL_PIECE_SIDE_PX = 34;

type MirrorPlate = {
  x: number;
  y: number;
  length: number;
  angle: number;
};

const mirrorPlates = {
  slash: [{ x: 0.5, y: 0.5, length: 0.86, angle: -45 }],
  backslash: [{ x: 0.5, y: 0.5, length: 0.86, angle: 45 }],
  "vertical-double": [
    { x: M === "now" ? 0.29 : 0.34, y: 0.5, length: 0.68, angle: 90 },
    { x: M === "now" ? 0.71 : 0.66, y: 0.5, length: 0.68, angle: 90 },
  ],
  "horizontal-double": [
    { x: 0.5, y: M === "now" ? 0.29 : 0.34, length: 0.68, angle: 0 },
    { x: 0.5, y: M === "now" ? 0.71 : 0.66, length: 0.68, angle: 0 },
  ],
} satisfies Record<
  Exclude<ReflectionPiece, "reflector" | "black-hole">,
  readonly MirrorPlate[]
>;

function getSidePx(place: ReflectionPiecePlace): number {
  return place.type === "cell"
    ? getReflectionCellPx(place.boardSize)
    : stockPieceSidePx[place.density];
}

function renderShape(piece: ReflectionPiece, sidePx: number): ReactNode {
  if (piece === "black-hole") {
    return (
      <circle
        cx={sidePx / 2}
        cy={sidePx / 2}
        r={BLACK_HOLE_RADIUS * sidePx}
        stroke="none"
      />
    );
  }
  if (piece === "reflector") {
    const side = REFLECTOR_SIDE * sidePx;
    const start = (sidePx - side) / 2;
    return <rect x={start} y={start} width={side} height={side} />;
  }
  const thickness = Math.max(
    MIRROR_THICKNESS * sidePx,
    MIRROR_MINIMUM_THICKNESS_PX,
  );
  return mirrorPlates[piece].map(({ x, y, length, angle }) => {
    const center = { x: x * sidePx, y: y * sidePx };
    return (
      <rect
        key={`${x},${y}`}
        x={center.x - (length * sidePx) / 2}
        y={center.y - thickness / 2}
        width={length * sidePx}
        height={thickness}
        transform={`rotate(${angle} ${center.x} ${center.y})`}
      />
    );
  });
}

function getPieceClassName(piece: ReflectionPiece, spent: boolean): string {
  if (M !== "now")
    return cn(
      piece === "black-hole" ? "fill-play-own" : "fill-play-touch",
      spent && "opacity-35",
    );
  if (spent) return "fill-play-recess";
  return piece === "black-hole"
    ? "fill-play-line"
    : "fill-play-touch stroke-play-line";
}

export function ReflectionPieceIcon({
  piece,
  place,
  spent = false,
  appearing = false,
}: ReflectionPieceIconProps) {
  const filterId = `reflection-recess-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const sidePx = getSidePx(place);
  const recessed = M === "now" && (spent || piece === "black-hole");

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${sidePx} ${sidePx}`}
      className={cn(
        "pointer-events-none relative size-full shrink-0 overflow-visible",
        appearing && appearingClassName,
      )}
      data-appearing={appearing ? "" : undefined}
    >
      {recessed ? (
        <PlayRecessFilter
          id={filterId}
          depth={spent ? "shallow" : "ink"}
          // 図の座標は、盤面の幅が FIGURE_WIDTH_PX のときの px。ほかの大きさでは、影も絵と同じ比で伸び縮みさせる。
          unitsPerPixel={1}
        />
      ) : null}
      <g
        filter={recessed ? `url(#${filterId})` : undefined}
        className={getPieceClassName(piece, spent)}
        strokeWidth={sidePx < SMALL_PIECE_SIDE_PX ? 1.3 : 1.6}
        strokeLinejoin="round"
      >
        {renderShape(piece, sidePx)}
      </g>
    </svg>
  );
}
