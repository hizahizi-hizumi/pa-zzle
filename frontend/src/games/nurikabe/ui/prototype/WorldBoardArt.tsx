import { type CSSProperties, type ReactNode, useId, useState } from "react";

import {
  listNurikabeNeighbors,
  type NurikabeCell,
} from "@/games/nurikabe/puzzle/board";
import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import { createRegionPath } from "@/games/nurikabe/ui/prototype/outline";
import {
  darkNoise,
  lightNoise,
  noise,
} from "@/games/nurikabe/ui/prototype/WorldGround";
import type { World } from "@/games/nurikabe/ui/prototype/world";
import { cn } from "@/lib/utils";

type Props = {
  world: Exclude<World, "now">;
  width: number;
  height: number;
  cells: readonly NurikabeCellView[];
  solved: boolean;
};

type ArtProps = Omit<Props, "world"> & {
  uid: string;
  seaPath: string;
  violatedSeaPath: string;
  violatedIslandPath: string;
  settled: ReadonlySet<number>;
  settledPath: (
    inset: number,
    radius: number,
    flushToBoard?: boolean,
  ) => string;
  islandPath: (inset: number, radius: number) => string;
};

const style = `
@keyframes nk-blot { from { stroke-width: 146 } to { stroke-width: 0 } }
@keyframes nk-wipe-x { to { transform: scaleX(0) } }
@keyframes nk-wipe-y { to { transform: scaleY(0) } }
@keyframes nk-shrink { from { transform: scale(1) } to { transform: scale(0) } }
.nk-cover { transform-box: fill-box; animation-fill-mode: forwards; }
@keyframes nk-spread { from { clip-path: circle(0% at var(--nk-x) var(--nk-y)) } to { clip-path: circle(150% at var(--nk-x) var(--nk-y)) } }
.nk-spread { animation: nk-spread 1300ms cubic-bezier(.4,.1,.5,1) both; }
@media (prefers-reduced-motion: reduce) { .nk-cover { display: none } .nk-spread { animation: nk-spread 1300ms cubic-bezier(.4,.1,.5,1) both; }
`;

type Heading = "right" | "left" | "down" | "up";

/** 直前に変えたマスから見て、こてや熊手を進める向き。 */
function findHeading(width: number, from: number, to: number): Heading {
  const isSameRow = Math.floor(from / width) === Math.floor(to / width);
  if (isSameRow) return to < from ? "left" : "right";
  if (from % width === to % width) return to < from ? "up" : "down";
  return "right";
}

type Laying = {
  world: World;
  states: readonly NurikabeCell[];
  /** 描き始めや世界の切り替えの時点で既に海だったマス。塗る動きを見せない。 */
  laidBefore: ReadonlySet<number>;
  lastChanged: number;
  headings: ReadonlyMap<number, Heading>;
};

/** 塗ったマスごとに1回だけ動きを見せるため、動きを見せない海を覚える。 */
function useLaying(
  world: World,
  width: number,
  cells: readonly NurikabeCellView[],
  solved: boolean,
): Laying {
  const states = cells.map(({ cell }) => cell);
  const isSea = (index: number) => states[index] === "sea";
  const [laying, setLaying] = useState<Laying>(() => ({
    world,
    states,
    laidBefore: new Set(states.flatMap((_, i) => (isSea(i) ? [i] : []))),
    lastChanged: 0,
    headings: new Map(),
  }));
  if (
    laying.world === world &&
    states.every((cell, index) => cell === laying.states[index])
  ) {
    return laying;
  }
  const from = laying.lastChanged;
  const changed = states
    .flatMap((cell, index) => (cell === laying.states[index] ? [] : [index]))
    .toSorted((a, b) => Math.abs(a - from) - Math.abs(b - from));
  const next: Laying = {
    world,
    states,
    laidBefore: new Set(
      states.flatMap((_, index) =>
        isSea(index) &&
        (laying.world !== world || solved || laying.laidBefore.has(index))
          ? [index]
          : [],
      ),
    ),
    lastChanged: changed.at(-1) ?? from,
    headings: new Map([
      ...laying.headings,
      ...changed.map((to) => [to, findHeading(width, from, to)] as const),
    ]),
  };
  setLaying(next);
  return next;
}

function findSettledCells(
  width: number,
  height: number,
  cells: readonly NurikabeCellView[],
): Set<number> {
  const found = new Set<number>();
  const queue = cells.flatMap((view, index) =>
    view.clue !== null && view.settled ? [index] : [],
  );
  for (const start of queue) found.add(start);
  for (const at of queue) {
    for (const next of listNurikabeNeighbors(width, height, at)) {
      if (cells[next]?.cell !== "sea" && !found.has(next)) {
        found.add(next);
        queue.push(next);
      }
    }
  }
  return found;
}

export function WorldBoardArt({ world, width, height, cells, solved }: Props) {
  const hasCells = world === "sandgrid" || world === "sandcheck";
  const uid = useId().replaceAll(":", "");
  const laying = useLaying(world, width, cells, solved);
  const indexOf = (x: number, y: number) => y * width + x;
  const isSea = (x: number, y: number) => cells[indexOf(x, y)]?.cell === "sea";
  const settled = findSettledCells(width, height, cells);
  const art: ArtProps = {
    uid,
    width,
    height,
    cells,
    solved,
    settled,
    seaPath: createRegionPath(width, height, isSea, {
      radius: seaRadii[world] ?? 26,
      flushToBoard: true,
      overscan: world === "ink" ? 14 : 0,
    }),
    violatedSeaPath: createRegionPath(
      width,
      height,
      (x, y) => isSea(x, y) && (cells[indexOf(x, y)]?.violating ?? false),
      {
        radius: seaRadii[world] ?? 20,
        flushToBoard: true,
        overscan: world === "ink" ? 14 : 0,
      },
    ),
    violatedIslandPath: createRegionPath(
      width,
      height,
      (x, y) => !isSea(x, y) && (cells[indexOf(x, y)]?.violating ?? false),
      {
        radius: seaRadii[world] ?? 16,
        inset: hasCells ? 0 : 4,
        flushToBoard: hasCells,
      },
    ),
    settledPath: (inset, radius, flushToBoard = false) =>
      createRegionPath(width, height, (x, y) => settled.has(indexOf(x, y)), {
        inset,
        radius,
        flushToBoard,
      }),
    islandPath: (inset, radius) =>
      createRegionPath(width, height, (x, y) => !isSea(x, y), {
        inset,
        radius,
      }),
  };
  const Art = arts[world];
  const viewBox = `0 0 ${width * 100} ${height * 100}`;
  const layerClassName = "absolute inset-0 size-full";
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
      style={{ boxShadow: `0 0 0 1.5px ${frames[world]}` }}
    >
      <svg aria-hidden="true" viewBox={viewBox} className={layerClassName}>
        <style>{style}</style>
        <Art {...art} />
        {cells.map((view, index) =>
          view.cell === "sea" && !laying.laidBefore.has(index) ? (
            <g
              // biome-ignore lint/suspicious/noArrayIndexKey: マスは盤面の位置が識別子
              key={index}
              transform={`translate(${(index % width) * 100} ${Math.floor(index / width) * 100})`}
            >
              {covers[world](laying.headings.get(index) ?? "right")}
            </g>
          ) : null,
        )}
      </svg>
      {solved ? (
        <svg
          aria-hidden="true"
          viewBox={viewBox}
          className={cn(layerClassName, "nk-spread")}
          style={
            {
              "--nk-x": `${(((laying.lastChanged % width) + 0.5) / width) * 100}%`,
              "--nk-y": `${((Math.floor(laying.lastChanged / width) + 0.5) / height) * 100}%`,
            } as CSSProperties
          }
        >
          <Completion {...art} world={world} />
        </svg>
      ) : null}
      <svg aria-hidden="true" viewBox={viewBox} className={layerClassName}>
        <Clues {...art} world={world} />
      </svg>
    </div>
  );
}

const seaRadii: Partial<Record<World, number>> = {
  plaster: 12,
  sandgrid: 10,
  sandcheck: 10,
};

const frames: Record<Exclude<World, "now">, string> = {
  ink: "#8f8a78",
  sand: "#8d8a74",
  sandgrid: "#6f7069",
  sandcheck: "#6f7069",
  isles: "#7fb4b0",
  plaster: "#7a5a36",
  block: "#7a4a22",
};

function Wipe({
  fill,
  heading,
  timing,
}: {
  fill: string;
  heading: Heading;
  timing: string;
}) {
  const look = {
    right: ["nk-wipe-x", "right"],
    left: ["nk-wipe-x", "left"],
    down: ["nk-wipe-y", "bottom"],
    up: ["nk-wipe-y", "top"],
  }[heading];
  return (
    <rect
      width="100"
      height="100"
      fill={fill}
      className="nk-cover"
      style={{
        transformOrigin: look[1],
        animation: `${look[0]} ${timing} forwards`,
      }}
    />
  );
}

/** 塗ったマスにかぶせ、下の海を見せながら消えていく元の面。 */
const covers: Record<Exclude<World, "now">, (heading: Heading) => ReactNode> = {
  ink: () => (
    <svg aria-hidden="true" width="100" height="100" overflow="hidden">
      <circle
        cx="50"
        cy="50"
        r="75"
        fill="none"
        stroke="#f6f0e2"
        className="nk-cover"
        style={{ animation: "nk-blot 260ms cubic-bezier(.2,.7,.3,1) forwards" }}
      />
    </svg>
  ),
  sand: (heading) => (
    <Wipe
      fill="#f0e9da"
      heading={heading}
      timing="200ms cubic-bezier(.3,.2,.2,1)"
    />
  ),
  sandgrid: (heading) => (
    <Wipe
      fill="#f0e9da"
      heading={heading}
      timing="200ms cubic-bezier(.3,.2,.2,1)"
    />
  ),
  sandcheck: (heading) => (
    <Wipe
      fill="#f0e9da"
      heading={heading}
      timing="200ms cubic-bezier(.3,.2,.2,1)"
    />
  ),
  isles: () => (
    <rect
      x="2"
      y="2"
      width="96"
      height="96"
      rx="34"
      fill="#f3e3ba"
      className="nk-cover"
      style={{
        transformOrigin: "center",
        animation: "nk-shrink 280ms cubic-bezier(.4,0,.3,1) forwards",
      }}
    />
  ),
  plaster: (heading) => (
    <Wipe
      fill="#a57b4f"
      heading={heading}
      timing="190ms cubic-bezier(.3,.1,.2,1)"
    />
  ),
  block: (heading) => (
    <Wipe fill="#b9784a" heading={heading} timing="170ms steps(4)" />
  ),
};

function Grid({
  width,
  height,
  stroke,
  strokeWidth = 2,
  dash,
}: {
  width: number;
  height: number;
  stroke: string;
  strokeWidth?: number;
  dash?: string;
}) {
  const vertical = Array.from(
    { length: width - 1 },
    (_, index) => `M${(index + 1) * 100} 0V${height * 100}`,
  );
  const horizontal = Array.from(
    { length: height - 1 },
    (_, index) => `M0 ${(index + 1) * 100}H${width * 100}`,
  );
  return (
    <path
      d={[...vertical, ...horizontal].join("")}
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeDasharray={dash}
    />
  );
}

function Texture({
  image,
  width,
  height,
  opacity = 1,
  clip,
}: {
  image: string;
  width: number;
  height: number;
  opacity?: number;
  clip?: string;
}) {
  const id = useId().replaceAll(":", "");
  return (
    <>
      <pattern id={id} width="1200" height="1200" patternUnits="userSpaceOnUse">
        <image
          href={image.slice('url("'.length, -'")'.length)}
          width="1200"
          height="1200"
        />
      </pattern>
      <rect
        width={width * 100}
        height={height * 100}
        fill={`url(#${id})`}
        opacity={opacity}
        clipPath={clip}
      />
    </>
  );
}

/** 岸に沿って内側へ重ねた線。海の幅は1マスなので、岸から50まで。 */
function CoastRings({
  path,
  clip,
  rings,
}: {
  path: string;
  clip: string;
  rings: readonly (readonly [width: number, color: string])[];
}) {
  return (
    <g clipPath={clip} fill="none" strokeLinejoin="round">
      {rings.map(([strokeWidth, color]) => (
        <path
          key={strokeWidth}
          d={path}
          stroke={color}
          strokeWidth={strokeWidth}
        />
      ))}
    </g>
  );
}

function InkArt(art: ArtProps) {
  const { uid, width, height, seaPath, settledPath } = art;
  const sea = "#24211f";
  return (
    <>
      <defs>
        <filter id={`${uid}rough`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.02"
            numOctaves="3"
            seed="4"
          />
          <feDisplacementMap in="SourceGraphic" scale="16" />
        </filter>
        <filter id={`${uid}bleed`} x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <clipPath id={`${uid}sea`}>
          <path d={seaPath} />
        </clipPath>
      </defs>
      <rect width={width * 100} height={height * 100} fill="#f6f0e2" />
      <Texture
        image={noise("0.45 0 0 0 0 0.35 0 0 0 0 0.2", "0.9 0.04", 3)}
        width={width}
        height={height}
        opacity={0.5}
      />
      <Grid
        width={width}
        height={height}
        stroke="rgb(110 90 60 / 0.34)"
        dash="10 10"
      />
      <path
        d={settledPath(10, 34)}
        fill="rgb(90 105 95 / 0.16)"
        filter={`url(#${uid}rough)`}
      />
      <path
        d={settledPath(17, 30)}
        fill="none"
        stroke="rgb(40 45 40 / 0.55)"
        strokeWidth="4"
        filter={`url(#${uid}rough)`}
      />
      <path
        d={seaPath}
        fill="none"
        stroke={sea}
        strokeWidth="16"
        opacity="0.35"
        filter={`url(#${uid}bleed)`}
      />
      <path d={seaPath} fill={sea} filter={`url(#${uid}rough)`} />
      <Texture
        image={noise(lightNoise, "0.012 0.03", 4)}
        width={width}
        height={height}
        opacity={0.26}
        clip={`url(#${uid}sea)`}
      />
      <g filter={`url(#${uid}rough)`}>
        <Violations {...art} sea="#c9391f" island="#f3d3c6" />
      </g>
    </>
  );
}

function SandArt(art: ArtProps) {
  const { uid, width, height, seaPath, settledPath } = art;
  return (
    <>
      <defs>
        <clipPath id={`${uid}sea`}>
          <path d={seaPath} />
        </clipPath>
      </defs>
      <rect width={width * 100} height={height * 100} fill="#f0e9da" />
      <Grid width={width} height={height} stroke="#d8ceb8" strokeWidth={3} />
      <path d={seaPath} fill="#8b918c" />
      <CoastRings
        path={seaPath}
        clip={`url(#${uid}sea)`}
        rings={[
          [76, "#b4b8b1"],
          [60, "#8b918c"],
          [44, "#b4b8b1"],
          [28, "#8b918c"],
          [12, "#d9dbd3"],
        ]}
      />
      <Texture
        image={noise(darkNoise, "0.8", 2)}
        width={width}
        height={height}
        opacity={0.4}
      />
      <path d={settledPath(9, 40)} fill="#4f6b35" />
      <path d={settledPath(15, 36)} fill="#6d8c46" />
      <path
        d={settledPath(28, 24)}
        fill="none"
        stroke="#88a65b"
        strokeWidth="8"
        strokeDasharray="2 17"
        strokeLinecap="round"
      />
      <Violations {...art} sea="rgb(196 58 34 / 0.82)" island="#eeb3a3" />
    </>
  );
}

/** 1マスごとに同じ苔の株と石の縁を敷き、島の広さを数えられるようにする。 */
function MossTiles({ uid, width, height, settledPath }: ArtProps) {
  return (
    <>
      <defs>
        <pattern
          id={`${uid}moss`}
          width="100"
          height="100"
          patternUnits="userSpaceOnUse"
        >
          <rect width="100" height="100" fill="#3f5a2b" />
          <rect x="3" y="3" width="94" height="94" rx="12" fill="#6b8b45" />
          <path
            d="M14 26q6-9 12 0M74 24q6-9 12 0M14 84q6-9 12 0M74 86q6-9 12 0M44 18q6-9 12 0"
            fill="none"
            stroke="#95b368"
            strokeWidth="5"
            strokeLinecap="round"
          />
        </pattern>
        <clipPath id={`${uid}island`}>
          <path d={settledPath(9, 6)} />
        </clipPath>
      </defs>
      <path d={settledPath(0, 10, true)} fill="#4d5350" />
      <rect
        width={width * 100}
        height={height * 100}
        fill={`url(#${uid}moss)`}
        clipPath={`url(#${uid}island)`}
      />
    </>
  );
}

function SandGridCompletion({
  uid,
  width,
  height,
  seaPath,
  islandPath,
}: ArtProps) {
  return (
    <>
      <path d={seaPath} fill="rgb(255 250 235 / 0.3)" />
      <defs>
        <pattern
          id={`${uid}flower`}
          width="100"
          height="100"
          patternUnits="userSpaceOnUse"
        >
          {[
            [20, 22, 11],
            [80, 24, 7],
            [79, 79, 10],
          ].map(([x = 0, y = 0, r = 0]) => (
            <g key={`${x}:${y}`}>
              <circle cx={x} cy={y} r={r} fill="#f6bccb" />
              <circle cx={x} cy={y} r={r * 0.35} fill="#fff4c9" />
            </g>
          ))}
        </pattern>
        <clipPath id={`${uid}bloom`}>
          <path d={islandPath(9, 6)} />
        </clipPath>
      </defs>
      <rect
        width={width * 100}
        height={height * 100}
        fill={`url(#${uid}flower)`}
        clipPath={`url(#${uid}bloom)`}
      />
    </>
  );
}

/** 違反の赤の上にも升目を通し、足りない数や余った数を数えられるようにする。 */
function CountableViolations(art: ArtProps) {
  const { uid, width, height, solved, violatedSeaPath, violatedIslandPath } =
    art;
  if (solved) return null;
  return (
    <>
      <clipPath id={`${uid}violated`}>
        <path d={violatedSeaPath + violatedIslandPath} />
      </clipPath>
      <Violations {...art} sea="rgb(196 58 34 / 0.82)" island="#eeb3a3" />
      <g clipPath={`url(#${uid}violated)`}>
        <Grid width={width} height={height} stroke="#8f2a16" strokeWidth={4} />
      </g>
    </>
  );
}

function SandGridArt(art: ArtProps) {
  const { uid, width, height, seaPath } = art;
  return (
    <>
      <defs>
        <clipPath id={`${uid}sea`}>
          <path d={seaPath} />
        </clipPath>
      </defs>
      <rect width={width * 100} height={height * 100} fill="#f3ecdd" />
      <path d={seaPath} fill="#8b918c" />
      <CoastRings
        path={seaPath}
        clip={`url(#${uid}sea)`}
        rings={[
          [68, "#b0b4ad"],
          [54, "#8b918c"],
          [36, "#b0b4ad"],
          [22, "#8b918c"],
        ]}
      />
      <Texture
        image={noise(darkNoise, "0.8", 2)}
        width={width}
        height={height}
        opacity={0.35}
      />
      <Grid width={width} height={height} stroke="#a69c84" strokeWidth={4} />
      <g clipPath={`url(#${uid}sea)`}>
        <Grid width={width} height={height} stroke="#6b716c" strokeWidth={4} />
      </g>
      <path d={seaPath} fill="none" stroke="#5d635f" strokeWidth="7" />
      <MossTiles {...art} />
      <CountableViolations {...art} />
    </>
  );
}

function SandCheckArt(art: ArtProps) {
  const { uid, width, height, seaPath } = art;
  const across = [14, 32, 50, 68, 86].map(
    (y) => `M0 ${y}h100M100 ${y + 100}h100`,
  );
  const down = [14, 32, 50, 68, 86].map(
    (x) => `M${x + 100} 0v100M${x} 100v100`,
  );
  return (
    <>
      <defs>
        <pattern
          id={`${uid}rake`}
          width="200"
          height="200"
          patternUnits="userSpaceOnUse"
        >
          <rect width="200" height="200" fill="#8f958f" />
          <path d="M100 0h100v100h-100zM0 100h100v100h-100z" fill="#878d87" />
          <path d={across.join("")} stroke="#b3b8b0" strokeWidth="7" />
          <path d={down.join("")} stroke="#b3b8b0" strokeWidth="7" />
        </pattern>
        <clipPath id={`${uid}sea`}>
          <path d={seaPath} />
        </clipPath>
      </defs>
      <rect width={width * 100} height={height * 100} fill="#f3ecdd" />
      <rect
        width={width * 100}
        height={height * 100}
        fill={`url(#${uid}rake)`}
        clipPath={`url(#${uid}sea)`}
      />
      <Texture
        image={noise(darkNoise, "0.8", 2)}
        width={width}
        height={height}
        opacity={0.35}
      />
      <Grid width={width} height={height} stroke="#a69c84" strokeWidth={4} />
      <g clipPath={`url(#${uid}sea)`}>
        <Grid width={width} height={height} stroke="#59605b" strokeWidth={5} />
      </g>
      <path d={seaPath} fill="none" stroke="#5d635f" strokeWidth="7" />
      <MossTiles {...art} />
      <CountableViolations {...art} />
    </>
  );
}

function IslesArt(art: ArtProps) {
  const { uid, width, height, seaPath, settledPath } = art;
  return (
    <>
      <defs>
        <clipPath id={`${uid}sea`}>
          <path d={seaPath} />
        </clipPath>
        <clipPath id={`${uid}land`}>
          <path d={settledPath(13, 40)} />
        </clipPath>
        <pattern
          id={`${uid}tree`}
          width="46"
          height="42"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="14" cy="15" r="13" fill="#3f7d3a" />
          <circle cx="11" cy="12" r="8" fill="#66a450" />
          <circle cx="37" cy="35" r="11" fill="#478740" />
          <circle cx="34" cy="32" r="6.5" fill="#72ad57" />
        </pattern>
      </defs>
      <rect width={width * 100} height={height * 100} fill="#f3e3ba" />
      <Texture
        image={noise("0.55 0 0 0 0 0.4 0 0 0 0 0.15", "0.03 0.05", 3)}
        width={width}
        height={height}
        opacity={0.35}
      />
      <Grid width={width} height={height} stroke="#dcc894" strokeWidth={3} />
      <path d={seaPath} fill="#0e6d8c" />
      <CoastRings
        path={seaPath}
        clip={`url(#${uid}sea)`}
        rings={[
          [74, "#1787a0"],
          [50, "#2ba3b2"],
          [28, "#6accc8"],
          [11, "#f4fffb"],
        ]}
      />
      <Texture
        image={noise(lightNoise, "0.015 0.06", 3)}
        width={width}
        height={height}
        opacity={0.35}
        clip={`url(#${uid}sea)`}
      />
      <path d={settledPath(13, 40)} fill="#5c9a4a" />
      <rect
        width={width * 100}
        height={height * 100}
        fill={`url(#${uid}tree)`}
        clipPath={`url(#${uid}land)`}
      />
      <Violations {...art} sea="rgb(214 62 38 / 0.85)" island="#f7bfa6" />
    </>
  );
}

function PlasterArt(art: ArtProps) {
  const { uid, width, height, seaPath, settledPath } = art;
  return (
    <>
      <defs>
        <clipPath id={`${uid}sea`}>
          <path d={seaPath} />
        </clipPath>
        <pattern
          id={`${uid}straw`}
          width="150"
          height="130"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M12 20l34 9M70 12l18 28M104 60l36-8M30 84l26-16M78 100l34 12M8 118l22-6M128 104l12 20"
            stroke="#c99e68"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M50 44l22 8M116 20l20 10M16 56l10 20M90 74l-14 14"
            stroke="#7f5a35"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </pattern>
        <pattern
          id={`${uid}trowel`}
          width="260"
          height="170"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M10 60Q90 10 200 46M60 130Q150 80 250 120M-10 150Q40 120 90 136"
            stroke="#ddd2bd"
            strokeWidth="5"
            fill="none"
          />
        </pattern>
        <filter id={`${uid}thick`} x="-5%" y="-5%" width="110%" height="110%">
          <feDropShadow
            dx="0"
            dy="7"
            stdDeviation="3"
            floodColor="#3b2410"
            floodOpacity="0.55"
          />
        </filter>
        <radialGradient id={`${uid}lamp`}>
          <stop offset="0" stopColor="#fff0b8" />
          <stop offset="1" stopColor="#ffc65c" />
        </radialGradient>
        <pattern
          id={`${uid}lattice`}
          width="50"
          height="50"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M25 0V50M0 25H50"
            stroke="#7a4a1c"
            strokeWidth="4"
            opacity="0.7"
          />
        </pattern>
      </defs>
      <rect width={width * 100} height={height * 100} fill="#a57b4f" />
      <rect
        width={width * 100}
        height={height * 100}
        fill={`url(#${uid}straw)`}
        opacity="0.5"
      />
      <Grid width={width} height={height} stroke="#7d5833" strokeWidth={3} />
      <path d={settledPath(0, 2)} fill="#5b3516" />
      <path d={settledPath(12, 2)} fill="#ffcf6e" />
      <path d={settledPath(12, 2)} fill={`url(#${uid}lattice)`} />
      <path d={seaPath} fill="#f7f1e4" filter={`url(#${uid}thick)`} />
      <rect
        width={width * 100}
        height={height * 100}
        fill={`url(#${uid}trowel)`}
        clipPath={`url(#${uid}sea)`}
      />
      <Violations {...art} sea="rgb(200 50 28 / 0.86)" island="#ffd4c7" />
    </>
  );
}

function BlockArt(art: ArtProps) {
  const { uid, width, height, seaPath, settledPath } = art;
  return (
    <>
      <defs>
        <clipPath id={`${uid}sea`}>
          <path d={seaPath} />
        </clipPath>
        <pattern
          id={`${uid}gouge`}
          width="120"
          height="64"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-24)"
        >
          <path
            d="M6 14q24-10 50 0M66 30q22-9 46 0M4 48q22-9 44 0M60 60q20-8 40 0"
            stroke="#cfa66c"
            strokeWidth="6"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M10 19q20-8 42 0M70 35q18-7 38 0M8 53q18-7 36 0"
            stroke="#fff3d6"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
        </pattern>
        <pattern
          id={`${uid}wave`}
          width="50"
          height="50"
          patternUnits="userSpaceOnUse"
        >
          <path
            d={[0, 25, 50]
              .flatMap((y, row) =>
                [-25, 25, 75].flatMap((x) =>
                  [24, 15, 6].map(
                    (r) =>
                      `M${x + (row % 2) * 25 - r} ${y + 25}a${r} ${r} 0 0 1 ${r * 2} 0`,
                  ),
                ),
              )
              .join("")}
            fill="none"
            stroke="#8fb0d2"
            strokeWidth="2.5"
          />
        </pattern>
        <filter id={`${uid}deep`} x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      <rect width={width * 100} height={height * 100} fill="#b9784a" />
      <Texture
        image={noise("0.35 0 0 0 0 0.16 0 0 0 0 0.05", "0.008 0.16", 4)}
        width={width}
        height={height}
        opacity={0.75}
      />
      <Grid width={width} height={height} stroke="#8f5630" strokeWidth={3} />
      <path d={settledPath(0, 14)} fill="#234a7d" />
      <path d={settledPath(0, 14)} fill={`url(#${uid}wave)`} />
      <path d={seaPath} fill="#ecd2a0" />
      <rect
        width={width * 100}
        height={height * 100}
        fill={`url(#${uid}gouge)`}
        clipPath={`url(#${uid}sea)`}
      />
      <g clipPath={`url(#${uid}sea)`}>
        <path
          d={seaPath}
          transform="translate(0 6)"
          fill="none"
          stroke="#5a3112"
          strokeWidth="22"
          opacity="0.6"
          filter={`url(#${uid}deep)`}
        />
        <path d={seaPath} fill="none" stroke="#7a4a22" strokeWidth="8" />
      </g>
      <Violations {...art} sea="rgb(200 46 24 / 0.84)" island="#ffd4c7" />
    </>
  );
}

function Violations({
  violatedSeaPath,
  violatedIslandPath,
  solved,
  sea,
  island,
}: ArtProps & { sea: string; island: string }) {
  if (solved) return null;
  return (
    <>
      <path d={violatedSeaPath} fill={sea} />
      <path d={violatedIslandPath} fill={island} />
    </>
  );
}

const arts: Record<Exclude<World, "now">, (props: ArtProps) => ReactNode> = {
  ink: InkArt,
  sand: SandArt,
  sandgrid: SandGridArt,
  sandcheck: SandCheckArt,
  isles: IslesArt,
  plaster: PlasterArt,
  block: BlockArt,
};

type ClueLook = {
  open: string;
  settled: string;
  violating: string;
  violatingMark?: string;
  mark: string;
  plate?: (settled: boolean, violating: boolean) => ReactNode;
};

const sandClueLook: ClueLook = {
  open: "#ffffff",
  settled: "#ffffff",
  violating: "#ffffff",
  violatingMark: "#a82a12",
  mark: "#5d7b3b",
  plate: (settled, violating) => (
    <g transform={settled ? "translate(11 11) scale(.78)" : undefined}>
      <path
        d="M50 14C74 12 88 30 86 52C85 76 68 87 48 86C26 86 13 72 15 49C16 28 28 15 50 14Z"
        fill={violating ? "#a82a12" : "#4d5350"}
      />
      <path
        d="M50 14C74 12 88 30 86 52C70 40 40 38 16 46C18 27 30 15 50 14Z"
        fill={violating ? "#bb3d22" : "#646b67"}
      />
    </g>
  ),
};

const clueLooks: Record<Exclude<World, "now">, ClueLook> = {
  ink: {
    open: "#24211f",
    settled: "#6d736a",
    violating: "#c9391f",
    mark: "#24211f",
  },
  sand: sandClueLook,
  sandgrid: sandClueLook,
  sandcheck: sandClueLook,
  isles: {
    open: "#5b3a17",
    settled: "#ffffff",
    violating: "#b32c14",
    mark: "#8c5a26",
    plate: (settled) =>
      settled ? <circle cx="50" cy="50" r="33" fill="#2f6a33" /> : null,
  },
  plaster: {
    open: "#fff6e2",
    settled: "#4a2508",
    violating: "#a82a12",
    mark: "#fff6e2",
    plate: (settled) =>
      settled ? <circle cx="50" cy="50" r="31" fill="#ffe09a" /> : null,
  },
  block: {
    open: "#1d1209",
    settled: "#f3ead6",
    violating: "#a82a12",
    mark: "#1d1209",
    plate: (settled) =>
      settled ? <circle cx="50" cy="50" r="33" fill="#234a7d" /> : null,
  },
};

function Clues({
  world,
  width,
  cells,
  settled,
}: ArtProps & { world: Exclude<World, "now"> }) {
  const look = clueLooks[world];
  return (
    <>
      {cells.map((view, index) => {
        const x = (index % width) * 100;
        const y = Math.floor(index / width) * 100;
        if (view.clue === null) {
          return view.cell === "island" ? (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: 試作
              key={index}
              cx={x + 50}
              cy={y + 50}
              r="11"
              opacity={settled.has(index) ? (world === "ink" ? 0.35 : 0) : 1}
              fill={
                view.violating
                  ? (look.violatingMark ?? look.violating)
                  : look.mark
              }
            />
          ) : null;
        }
        return (
          <g
            // biome-ignore lint/suspicious/noArrayIndexKey: マスは盤面の位置が識別子
            key={index}
            transform={`translate(${x} ${y})`}
            data-art-cell={index}
          >
            <g data-nurikabe-clue="">
              {look.plate?.(view.settled, view.violating)}
              <text
                x="50"
                y="50"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={view.clue > 9 ? 46 : 56}
                fontWeight="700"
                fill={
                  view.violating
                    ? look.violating
                    : view.settled
                      ? look.settled
                      : look.open
                }
              >
                {view.clue}
              </text>
            </g>
          </g>
        );
      })}
    </>
  );
}

/** 最後に塗ったマスから広がる、完成の姿。 */
function Completion(art: ArtProps & { world: Exclude<World, "now"> }) {
  const { world, uid, width, height, seaPath, islandPath } = art;
  const full = { width: width * 100, height: height * 100 };
  const looks: Record<Exclude<World, "now">, ReactNode> = {
    ink: (
      <>
        <path d={seaPath} fill="#24548a" filter={`url(#${uid}rough)`} />
        <Texture
          image={noise(lightNoise, "0.012 0.03", 4)}
          width={width}
          height={height}
          opacity={0.5}
          clip={`url(#${uid}sea)`}
        />
      </>
    ),
    sand: (
      <>
        <path d={seaPath} fill="rgb(255 250 235 / 0.22)" />
        <path
          d={islandPath(17, 32)}
          fill="none"
          stroke="#f3b6c4"
          strokeWidth="11"
          strokeDasharray="0 31"
          strokeLinecap="round"
        />
      </>
    ),
    sandgrid: <SandGridCompletion {...art} />,
    sandcheck: <SandGridCompletion {...art} />,
    isles: (
      <>
        <path d={seaPath} fill="rgb(120 240 228 / 0.42)" />
        <path
          d={seaPath}
          fill="none"
          stroke="#ffffff"
          strokeWidth="9"
          clipPath={`url(#${uid}sea)`}
        />
      </>
    ),
    plaster: (
      <>
        <path d={seaPath} fill="rgb(62 52 92 / 0.62)" />
        <g clipPath={`url(#${uid}sea)`}>
          <path
            d={islandPath(0, 6)}
            fill="none"
            stroke="#ffc65c"
            strokeWidth="60"
            opacity="0.75"
            style={{ filter: "blur(9px)" }}
          />
        </g>
      </>
    ),
    block: (
      <>
        <rect {...full} fill="#f8f3e6" />
        <path d={islandPath(3, 16)} fill="#24508a" />
        <path d={islandPath(3, 16)} fill={`url(#${uid}wave)`} />
        <Texture
          image={noise(lightNoise, "0.5", 2)}
          width={width}
          height={height}
          opacity={0.55}
        />
      </>
    ),
  };
  return looks[world];
}
