import type { ReactNode } from "react";

import type { ReflectionPiece } from "@/games/reflection/puzzle/board";
import {
  reflectionBlackHoleClassNames,
  reflectionMirrorGlassClassNames,
  reflectionMirrorSideClassNames,
  reflectionPieceToneClassNames,
} from "@/games/reflection/ui/reflection-tone";
import { cn } from "@/lib/utils";

type ReflectionPieceIconSize = "cell" | "stock";

type ReflectionPieceIconProps = {
  piece: ReflectionPiece;
  size: ReflectionPieceIconSize;
  appearing?: boolean;
};

const sizeClassNames = {
  cell: "size-[80%]",
  stock: "size-6",
} as const satisfies Record<ReflectionPieceIconSize, string>;

const appearingClassName =
  "animate-in fade-in-0 zoom-in-125 duration-(--duration-normal) motion-reduce:animate-none";

const MIRROR_THICKNESS = 16;
const REFLECTOR_SIDE = 58;
const MIRROR_FRAME_WIDTH = 5;
const REFLECTOR_FRAME_WIDTH = 9;
const MIRROR_SIDE_DEPTH = 6;
const GLINT_WIDTH = 9;
const GLINT_MAX_SLANT = 8;
const BLACK_HOLE_RADIUS = 33;
const BLACK_HOLE_SLOPE_RADIUS = 26;
const BLACK_HOLE_BOTTOM_RADIUS = 19;
/** 手前の壁だけが見えるよう、底を奥へずらして穴に見せる。 */
const BLACK_HOLE_BOTTOM_Y = 46;
/** 光路とピースの形を切り離して見せるため、背景色の縁を取る。 */
const HALO_WIDTH = 4;

type MirrorPlate = {
  x: number;
  y: number;
  length: number;
  thickness: number;
  angle: number;
  frameWidth: number;
};

const diagonalPlate = {
  x: 50,
  y: 50,
  length: 84,
  thickness: MIRROR_THICKNESS,
  frameWidth: MIRROR_FRAME_WIDTH,
} as const;
const doublePlate = {
  length: 68,
  thickness: MIRROR_THICKNESS,
  frameWidth: MIRROR_FRAME_WIDTH,
} as const;

const mirrorPlates = {
  slash: [{ ...diagonalPlate, angle: -45 }],
  backslash: [{ ...diagonalPlate, angle: 45 }],
  "vertical-double": [
    { ...doublePlate, x: 30, y: 48, angle: 90 },
    { ...doublePlate, x: 70, y: 48, angle: 90 },
  ],
  "horizontal-double": [
    { ...doublePlate, x: 50, y: 26, angle: 0 },
    { ...doublePlate, x: 50, y: 68, angle: 0 },
  ],
  reflector: [
    {
      x: 50,
      y: 50,
      length: REFLECTOR_SIDE,
      thickness: REFLECTOR_SIDE,
      angle: 0,
      frameWidth: REFLECTOR_FRAME_WIDTH,
    },
  ],
} as const satisfies Record<
  Exclude<ReflectionPiece, "black-hole">,
  readonly MirrorPlate[]
>;

function renderPlate(
  { x, y, length, thickness, angle }: MirrorPlate,
  outset: number,
  className: string,
  depth = 0,
): ReactNode {
  const width = length + outset * 2;
  const height = thickness + outset * 2;
  return (
    <rect
      key={`${x},${y},${depth}`}
      x={x - width / 2}
      y={y - height / 2}
      width={width}
      height={height}
      transform={`translate(0 ${depth}) rotate(${angle} ${x} ${y})`}
      className={className}
    />
  );
}

function renderGlint({
  x,
  y,
  length,
  thickness,
  angle,
  frameWidth,
}: MirrorPlate): ReactNode {
  const half = thickness / 2 - frameWidth;
  const slant = Math.min(half, GLINT_MAX_SLANT);
  const start = x - length / 8;
  return (
    <polygon
      key={`${x},${y}`}
      points={[
        `${start + slant},${y - half}`,
        `${start + slant + GLINT_WIDTH},${y - half}`,
        `${start - slant + GLINT_WIDTH},${y + half}`,
        `${start - slant},${y + half}`,
      ].join(" ")}
      transform={`rotate(${angle} ${x} ${y})`}
      className="fill-white"
    />
  );
}

function renderPiece(piece: ReflectionPiece, haloShown: boolean): ReactNode {
  if (piece === "black-hole") {
    return (
      <>
        {haloShown ? (
          <circle
            cx="50"
            cy="50"
            r={BLACK_HOLE_RADIUS + HALO_WIDTH}
            className="fill-background"
          />
        ) : null}
        <circle
          cx="50"
          cy="50"
          r={BLACK_HOLE_RADIUS}
          className="fill-current"
        />
        <circle
          cx="50"
          cy="50"
          r={BLACK_HOLE_SLOPE_RADIUS}
          className={reflectionBlackHoleClassNames.slope}
        />
        <circle
          cx="50"
          cy={BLACK_HOLE_BOTTOM_Y}
          r={BLACK_HOLE_BOTTOM_RADIUS}
          className={reflectionBlackHoleClassNames.bottom}
        />
      </>
    );
  }
  const plates: readonly MirrorPlate[] = mirrorPlates[piece];
  return (
    <>
      {haloShown
        ? [0, MIRROR_SIDE_DEPTH].flatMap((depth) =>
            plates.map((plate) =>
              renderPlate(plate, HALO_WIDTH, "fill-background", depth),
            ),
          )
        : null}
      {plates.map((plate) =>
        renderPlate(
          plate,
          0,
          reflectionMirrorSideClassNames[piece],
          MIRROR_SIDE_DEPTH,
        ),
      )}
      {plates.map((plate) => renderPlate(plate, 0, "fill-current"))}
      {plates.map((plate) =>
        renderPlate(
          plate,
          -plate.frameWidth,
          reflectionMirrorGlassClassNames[piece],
        ),
      )}
      {plates.map(renderGlint)}
    </>
  );
}

export function ReflectionPieceIcon({
  piece,
  size,
  appearing = false,
}: ReflectionPieceIconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className={cn(
        "pointer-events-none shrink-0 overflow-visible",
        sizeClassNames[size],
        reflectionPieceToneClassNames[piece],
        appearing && appearingClassName,
      )}
      data-appearing={appearing ? "" : undefined}
    >
      {renderPiece(piece, size === "cell")}
    </svg>
  );
}
