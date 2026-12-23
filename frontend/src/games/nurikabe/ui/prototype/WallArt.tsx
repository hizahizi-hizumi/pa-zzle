import { type ReactNode, useId } from "react";

import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import type { ClosedIsland } from "@/games/nurikabe/ui/board/NurikabeBoard/closed-islands";
import {
  CLOSED_ISLAND_ATTRIBUTE,
  MOSS_STEP_ATTRIBUTE,
} from "@/games/nurikabe/ui/board/NurikabeBoard/garden-attributes";
import { MossIsland } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeGarden/MossIsland";
import { createRegionOutline } from "@/games/nurikabe/ui/board/NurikabeBoard/region-outline";
import type { WallWorld } from "@/games/nurikabe/ui/prototype/wall-worlds";

type WallArtProps = {
  world: WallWorld;
  width: number;
  height: number;
  cells: readonly NurikabeCellView[];
  closedIslands: readonly ClosedIsland[];
  bloomSteps: readonly (number | null)[];
  solved: boolean;
};

const palettes = {
  plaster: {
    blank: "#85592f",
    blankRule: "#b58a5c",
    wall: "#f8f2e4",
    wallRule: "#d6cab0",
    edge: "#6b4a28",
    frame: "#4f2b10",
    redBlank: "#f2b5a4",
    redWall: "#e0705a",
    redRule: "#a4452c",
  },
  rooms: {
    blank: "#ead9b8",
    blankRule: "#bfa67a",
    wall: "#5d5048",
    wallRule: "#7b6c62",
    edge: "#332a25",
    frame: "#cbb89c",
    redBlank: "#f2b5a4",
    redWall: "#c8452c",
    redRule: "#8f2a16",
  },
  yard: {
    blank: "#f3ecdd",
    blankRule: "#a69c84",
    wall: "#a9b1ba",
    wallRule: "#848e99",
    edge: "#59636f",
    frame: "#4d5350",
    redBlank: "#eeb3a3",
    redWall: "#c8452c",
    redRule: "#8f2a16",
  },
  kura: {
    blank: "#6a737e",
    blankRule: "#8b939d",
    wall: "#fbfaf4",
    wallRule: "#d5d2c6",
    edge: "#a9a695",
    frame: "#e9c46a",
    redBlank: "#f2b5a4",
    redWall: "#e0705a",
    redRule: "#a4452c",
  },
  paint: {
    blank: "#b9654a",
    blankRule: "#8d4a36",
    wall: "#cfe8e0",
    wallRule: "#9cc6bb",
    edge: "#4c8a80",
    frame: "#2f5f66",
    redBlank: "#f7c6bb",
    redWall: "#c8281c",
    redRule: "#7a150c",
  },
} as const;

/** 1マスごとの、まだ塗っていない所の模様。 */
const blankMarks: Record<WallWorld, (index: number) => ReactNode> = {
  plaster: (index) => {
    const turn = (index * 47) % 180;
    return (
      <g stroke="#6f4824" strokeWidth="4" strokeLinecap="round">
        <path d="M22 26l14 5" transform={`rotate(${turn} 29 28)`} />
        <path d="M66 72l15 -4" transform={`rotate(${turn / 2} 73 70)`} />
        <path
          d="M74 24l10 9"
          stroke="#a3794b"
          transform={`rotate(${turn} 79 28)`}
        />
        <path d="M20 74l13 6" stroke="#a3794b" />
      </g>
    );
  },
  rooms: (index) => (
    <path
      d={
        index % 2
          ? "M0 34H100M0 67H62M62 67V100"
          : "M0 34H100M0 67H100M38 34V67"
      }
      stroke="#d8c296"
      strokeWidth="3"
      fill="none"
    />
  ),
  yard: () => null,
  kura: () => (
    <>
      <rect x="9" y="9" width="82" height="82" rx="4" fill="#565f6a" />
    </>
  ),
  paint: () => (
    <path
      d="M0 33H100M0 67H100M50 0V33M25 33V67M75 33V67M50 67V100"
      stroke="#cf8a70"
      strokeWidth="5"
      fill="none"
    />
  ),
};

/** 1マスごとの、囲み終えた所。 */
const closedMarks: Record<
  Exclude<WallWorld, "yard">,
  (
    index: number,
    clue: boolean,
    reward: (children: ReactNode) => ReactNode,
    width: number,
  ) => ReactNode
> = {
  plaster: (_index, clue, reward) => (
    <>
      <rect width="100" height="100" fill="#ffe9b4" />
      {reward(<rect width="100" height="100" fill="#ffc94a" />)}
      {clue ? null : (
        <path d="M50 0V100M0 50H100" stroke="#a5672c" strokeWidth="5" />
      )}
      <path d="M0 0H100V100H0Z" stroke="#7a4418" strokeWidth="9" fill="none" />
    </>
  ),
  rooms: (index, clue, reward, width) => {
    const upright = (Math.floor(index / width) + (index % width)) % 2 === 0;
    return (
      <>
        <rect width="100" height="100" fill={upright ? "#b7c37a" : "#a6b469"} />
        <path
          d={
            upright
              ? "M20 4V96M40 4V96M60 4V96M80 4V96"
              : "M4 20H96M4 40H96M4 60H96M4 80H96"
          }
          stroke={upright ? "#a5b268" : "#95a359"}
          strokeWidth="4"
        />
        <path
          d="M0 0H100V100H0Z"
          stroke="#6f7f3a"
          strokeWidth="6"
          fill="none"
        />
        {clue
          ? null
          : reward(
              <>
                <path
                  d="M28 24Q50 30 72 24Q78 50 72 76Q50 70 28 76Q22 50 28 24Z"
                  fill="#4a5f94"
                />
                <circle cx="50" cy="50" r="6" fill="#e8d9a8" />
              </>,
            )}
      </>
    );
  },
  kura: (_index, clue, reward) => (
    <>
      <rect width="100" height="100" fill="#2f5380" />
      <path d="M0 0H100V100H0Z" stroke="#7fa3cf" strokeWidth="6" fill="none" />
      {clue
        ? null
        : reward(
            <g fill="#f2cf73">
              {[0, 72, 144, 216, 288].map((angle) => (
                <circle
                  key={angle}
                  cx="50"
                  cy="34"
                  r="12"
                  transform={`rotate(${angle} 50 50)`}
                />
              ))}
              <circle cx="50" cy="50" r="7" fill="#2f5380" />
            </g>,
          )}
    </>
  ),
  paint: (_index, clue, reward) => (
    <>
      <rect width="100" height="100" fill="#5fa9c9" />
      <path d="M12 62L62 12M34 86L86 34" stroke="#8fc8de" strokeWidth="11" />
      {reward(<rect width="100" height="100" fill="#ffd866" />)}
      <path d="M0 0H100V100H0Z" stroke="#ffffff" strokeWidth="13" fill="none" />
      {clue
        ? null
        : reward(
            <>
              <rect
                x="16"
                y="66"
                width="68"
                height="20"
                rx="4"
                fill="#8f4526"
              />
              {[28, 50, 72].map((x) => (
                <circle
                  key={x}
                  cx={x}
                  cy="59"
                  r="10"
                  fill={x === 50 ? "#fff" : "#ee6a7c"}
                />
              ))}
            </>,
          )}
    </>
  ),
};

function createRulePath(width: number, height: number): string {
  return [
    ...Array.from(
      { length: width - 1 },
      (_, i) => `M${(i + 1) * 100} 0V${height * 100}`,
    ),
    ...Array.from(
      { length: height - 1 },
      (_, i) => `M0 ${(i + 1) * 100}H${width * 100}`,
    ),
  ].join("");
}

export function WallArt({
  world,
  width,
  height,
  cells,
  closedIslands,
  bloomSteps,
  solved,
}: WallArtProps) {
  const id = useId();
  const palette = palettes[world];
  const isWall = (index: number) => cells[index]?.cell === "sea";
  const isRed = (index: number) =>
    !solved && (cells[index]?.violating ?? false);
  const outline = (includes: (index: number) => boolean) =>
    createRegionOutline(width, height, includes, {
      radius: world === "plaster" ? 12 : 5,
      flushToBoard: true,
    });
  const wallPath = outline(isWall);
  const redWallPath = outline((index) => isWall(index) && isRed(index));
  const redBlankPath = outline((index) => !isWall(index) && isRed(index));
  const rulePath = createRulePath(width, height);
  const place = (index: number) =>
    `translate(${(index % width) * 100} ${Math.floor(index / width) * 100})`;
  const center = (index: number) => ({
    x: (index % width) * 100 + 50,
    y: Math.floor(index / width) * 100 + 50,
  });
  // 塀の芯。隣り合う壁の中心を結ぶ。
  const spine = cells
    .flatMap((_, index) => {
      if (!isWall(index) || isRed(index)) return [];
      const { x, y } = center(index);
      const right =
        index % width < width - 1 && isWall(index + 1) && !isRed(index + 1)
          ? [`M${x} ${y}h100`]
          : [];
      const down =
        isWall(index + width) && !isRed(index + width)
          ? [`M${x} ${y}v100`]
          : [];
      return [`M${x} ${y}h0`, ...right, ...down];
    })
    .join("");
  const spineX = cells
    .flatMap((_, index) => {
      if (!isWall(index)) return [];
      const { x, y } = center(index);
      const horizontal =
        (index % width > 0 && isWall(index - 1)) ||
        (index % width < width - 1 && isWall(index + 1));
      const vertical = isWall(index - width) || isWall(index + width);
      return horizontal || !vertical
        ? [`M${x - 50} ${y}h100`]
        : [`M${x} ${y - 50}v100`];
    })
    .join("");

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width * 100} ${height * 100}`}
      className="pointer-events-none absolute inset-0 size-full"
    >
      <defs>
        <clipPath id={`${id}w`}>
          <path d={wallPath} />
        </clipPath>
        <clipPath id={`${id}r`}>
          <path d={redWallPath + redBlankPath} />
        </clipPath>
      </defs>
      <rect width={width * 100} height={height * 100} fill={palette.blank} />
      <path d={redBlankPath} fill={palette.redBlank} />
      {cells.map((view, index) =>
        isWall(index) || isRed(index) ? null : (
          <g key={place(index)} transform={place(index)}>
            {world === "plaster" && view.clue !== null
              ? null
              : blankMarks[world](index)}
          </g>
        ),
      )}
      <path
        d={rulePath}
        stroke={palette.blankRule}
        strokeWidth={world === "kura" ? 7 : 4}
      />
      <path d={wallPath} fill={palette.wall} />
      <path d={redWallPath} fill={palette.redWall} />
      <g clipPath={`url(#${id}w)`} fill="none">
        {world === "plaster" || world === "kura"
          ? cells.map((_, index) =>
              isWall(index) ? (
                <path
                  key={place(index)}
                  transform={place(index)}
                  d={
                    (index + Math.floor(index / width)) % 2
                      ? "M16 70Q46 34 88 40"
                      : "M12 38Q52 78 90 58"
                  }
                  stroke={
                    isRed(index)
                      ? "#f3c3b6"
                      : world === "kura"
                        ? "#e9e6da"
                        : "#e3d8c0"
                  }
                  strokeWidth="7"
                  strokeLinecap="round"
                />
              ) : null,
            )
          : null}
        {world === "paint"
          ? cells.map((_, index) =>
              isWall(index) ? (
                <path
                  key={place(index)}
                  transform={place(index)}
                  d="M18 0V100M52 0V100M84 0V100"
                  stroke={isRed(index) ? "#d8463a" : "#bfdfd6"}
                  strokeWidth="9"
                />
              ) : null,
            )
          : null}
        {world === "yard" ? (
          <>
            <path
              d={spineX}
              stroke="#959ea9"
              strokeWidth="80"
              strokeDasharray="9 11"
            />
            <path
              d={spine}
              stroke={palette.edge}
              strokeWidth="30"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={spine}
              stroke="#dfe4e8"
              strokeWidth="18"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d={redWallPath} fill="#bd4a33" fillOpacity="0.9" />
          </>
        ) : null}
        {world === "rooms" ? (
          <path d={wallPath} stroke="#cbb89c" strokeWidth="22" />
        ) : null}
        <path d={rulePath} stroke={palette.wallRule} strokeWidth="4" />
      </g>
      <path
        d={rulePath}
        clipPath={`url(#${id}r)`}
        stroke={palette.redRule}
        strokeWidth="4"
      />
      <path d={wallPath} fill="none" stroke={palette.edge} strokeWidth="7" />
      {closedIslands.map((island) => {
        if (world === "yard")
          return (
            <MossIsland
              key={island.clueCell}
              width={width}
              height={height}
              island={island}
            />
          );
        const inside = new Set(island.cells.map(({ cellIndex }) => cellIndex));
        return (
          <g
            key={island.clueCell}
            {...{ [CLOSED_ISLAND_ATTRIBUTE]: island.clueCell }}
          >
            <clipPath id={`${id}i${island.clueCell}`}>
              <path d={outline((index) => inside.has(index))} />
            </clipPath>
            <g clipPath={`url(#${id}i${island.clueCell})`}>
              <path
                d={outline((index) => inside.has(index))}
                fill={palette.frame}
              />
              {island.cells.map(({ cellIndex, step }) => (
                <g key={cellIndex} transform={place(cellIndex)}>
                  <g
                    {...{ [MOSS_STEP_ATTRIBUTE]: step }}
                    className="origin-center [transform-box:fill-box]"
                  >
                    {closedMarks[world](
                      cellIndex,
                      cells[cellIndex]?.clue !== null,
                      (children) =>
                        solved ? (
                          <g
                            data-bloom-step={bloomSteps[cellIndex] ?? 0}
                            className="origin-center [transform-box:fill-box]"
                          >
                            {children}
                          </g>
                        ) : null,
                      width,
                    )}
                  </g>
                </g>
              ))}
              <path
                d={outline((index) => inside.has(index))}
                fill="none"
                stroke={palette.frame}
                strokeWidth="22"
              />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
