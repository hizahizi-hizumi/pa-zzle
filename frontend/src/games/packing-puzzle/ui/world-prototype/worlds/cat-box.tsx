import { memo, useId } from "react";

import {
  isPackingPuzzleOpenCell,
  listPackingPuzzleOpenCells,
} from "@/games/packing-puzzle/puzzle/board";
import {
  type PackingPuzzleCell,
  type PackingPuzzleShape,
  rotatePackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import { createStraightOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";
import type {
  PrototypeWorld,
  WorldCoverProps,
  WorldFrameProps,
  WorldPieceProps,
  WorldTrayProps,
} from "@/games/packing-puzzle/ui/world-prototype/world";
import { cn } from "@/lib/utils";

const colors = {
  floor: "#f1e8da",
  floorSeam: "#e6d9c5",
  shadow: "rgb(74 50 28 / 0.28)",
  cardLight: "#e3bd8a",
  cardDark: "#8f6233",
  cardInside: "#b5834c",
  tape: "#efdcae",
  bed: "#d3dfe6",
  bedStitch: "#a9bcc9",
  bedShade: "rgb(60 60 80 / 0.2)",
  yarn: "#b56a78",
  yarnLine: "#8c4655",
  yarnLight: "#cf8d98",
  cushion: "#93a077",
  cushionEdge: "#7a8760",
  cushionStitch: "#b5c09c",
  focus: "#1d4ed8",
  earInside: "#eaa49a",
  pupil: "#231c1a",
  glint: "#ffffff",
  dusk: "rgb(58 44 84 / 0.16)",
  gauze: "#fbdfc6",
  gauzeHem: "#fffaf0",
  gauzeStitch: "#d99a86",
  breath: "#fff6e2",
  breathEdge: "#5b4a78",
} as const;

type CatPattern = "plain" | "stripes" | "patches" | "point";

type Coat = {
  pattern: CatPattern;
  body: string;
  /** 外周の線。 */
  line: string;
  /** 折れ目・頭・尾の線。濃い毛の上では明るくする。 */
  innerLine?: string;
  /** 顔の線。濃い毛の上では明るくする。 */
  faceLine: string;
  marks: readonly string[];
  paw: string;
  muzzle: string | null;
  tailTip: string;
  eye: string;
  /** 閉じた目の線（左・右）。省くと顔の線の色。 */
  lids?: readonly [string, string];
};

/** 手元の並びの順。並びの近い猫ほど、色と柄を離す。 */
const coats: readonly Coat[] = [
  // 茶トラ
  {
    pattern: "stripes",
    body: "#f0a550",
    line: "#8f4d17",
    faceLine: "#7a3f12",
    marks: ["#cd7426"],
    paw: "#fbe3c0",
    muzzle: "#fbe3c0",
    tailTip: "#cd7426",
    eye: "#a9c24a",
  },
  // 黒
  {
    pattern: "plain",
    body: "#45424b",
    line: "#1d1b21",
    innerLine: "#8b8494",
    faceLine: "#c9c3cf",
    marks: [],
    paw: "#5a5662",
    muzzle: null,
    tailTip: "#45424b",
    eye: "#f2cf4a",
  },
  // 三毛
  {
    pattern: "patches",
    body: "#fdf8ee",
    line: "#6e5643",
    faceLine: "#6e5643",
    marks: ["#e8954a", "#54474a"],
    paw: "#fdf8ee",
    muzzle: null,
    tailTip: "#54474a",
    eye: "#a9c24a",
    lids: ["#5e3413", "#fff3d8"],
  },
  // 灰色
  {
    pattern: "plain",
    body: "#8d9db0",
    line: "#465363",
    faceLine: "#3b4654",
    marks: [],
    paw: "#a9b6c5",
    muzzle: null,
    tailTip: "#8d9db0",
    eye: "#f2cf4a",
  },
  // クリーム
  {
    pattern: "plain",
    body: "#f7dfae",
    line: "#a37a3c",
    faceLine: "#8a6430",
    marks: [],
    paw: "#fff3d8",
    muzzle: "#fff3d8",
    tailTip: "#e9c27c",
    eye: "#7fb2cf",
  },
  // はちわれ
  {
    pattern: "patches",
    body: "#fbfaf7",
    line: "#2f2c33",
    faceLine: "#4a454e",
    marks: ["#3f3c45"],
    paw: "#fbfaf7",
    muzzle: null,
    tailTip: "#3f3c45",
    eye: "#a9c24a",
    lids: ["#fff3d8", "#fff3d8"],
  },
  // キジトラ
  {
    pattern: "stripes",
    body: "#a98560",
    line: "#4a3522",
    faceLine: "#3f2c1b",
    marks: ["#5f452c"],
    paw: "#c9ab86",
    muzzle: "#e0c8a6",
    tailTip: "#5f452c",
    eye: "#c5cf52",
  },
  // 白
  {
    pattern: "plain",
    body: "#fffdf8",
    line: "#97897a",
    faceLine: "#85776a",
    marks: [],
    paw: "#fffdf8",
    muzzle: null,
    tailTip: "#fffdf8",
    eye: "#6db4dc",
  },
  // サバ白
  {
    pattern: "stripes",
    body: "#cdd3d6",
    line: "#565f66",
    faceLine: "#4b545b",
    marks: ["#7d888f"],
    paw: "#ffffff",
    muzzle: "#ffffff",
    tailTip: "#7d888f",
    eye: "#a9c24a",
  },
  // シャム
  {
    pattern: "point",
    body: "#ebddc9",
    line: "#5a4335",
    faceLine: "#e6d5c0",
    marks: ["#6b5142"],
    paw: "#6b5142",
    muzzle: null,
    tailTip: "#6b5142",
    eye: "#7cc4ee",
  },
  // さび
  {
    pattern: "patches",
    body: "#5a4238",
    line: "#2b1d17",
    innerLine: "#a58570",
    faceLine: "#e8c9a8",
    marks: ["#d38743"],
    paw: "#5a4238",
    muzzle: null,
    tailTip: "#d38743",
    eye: "#c5cf52",
  },
  // チョコ
  {
    pattern: "plain",
    body: "#94583c",
    line: "#4b2717",
    innerLine: "#5c3320",
    faceLine: "#f0d2bd",
    marks: [],
    paw: "#ab6d4e",
    muzzle: null,
    tailTip: "#94583c",
    eye: "#a9d06a",
  },
];

type Point = readonly [x: number, y: number];

function formatLength(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

/** 角ばった外周の線の角を、弧で丸める。 */
function createRoundedOutlinePath(
  cells: readonly PackingPuzzleCell[],
  inset: number,
  radius: number,
): string {
  return createStraightOutlinePath(cells, inset)
    .split("Z")
    .filter((loop) => loop !== "")
    .map((loop) => {
      const points = loop
        .slice(1)
        .split("L")
        .map((point): Point => {
          const [x, y] = point.split(" ").map(Number);
          return [x!, y!];
        });
      const corners = points.map(([x, y], index) => {
        const toward = ([toX, toY]: Point) => {
          const length = Math.hypot(toX - x, toY - y);
          const ratio = Math.min(radius, length / 2) / length;
          return `${formatLength(x + (toX - x) * ratio)} ${formatLength(y + (toY - y) * ratio)}`;
        };
        return `${toward(points.at(index - 1)!)}Q${formatLength(x)} ${formatLength(y)} ${toward(points[(index + 1) % points.length]!)}`;
      });
      return `M${corners.join("L")}Z`;
    })
    .join("");
}

type Direction = "up" | "right" | "down" | "left";

const directionSteps: Record<Direction, PackingPuzzleCell> = {
  up: { row: -1, column: 0 },
  right: { row: 0, column: 1 },
  down: { row: 1, column: 0 },
  left: { row: 0, column: -1 },
};

/** 端を下に向けて描いた絵を、その端の向きへ回す角度。 */
const outwardAngles: Record<Direction, number> = {
  down: 0,
  left: 90,
  up: 180,
  right: 270,
};

type BodyCell = PackingPuzzleCell & {
  /** 顔の側から来た向き。顔のマスでは `null`。 */
  heading: Direction | null;
  distance: number;
  isEnd: boolean;
};

type CatBody = {
  face: BodyCell;
  tail: BodyCell;
  paws: readonly BodyCell[];
  /** 顔に近い順の、顔と尾のほかのマス。 */
  back: readonly BodyCell[];
};

/** 顔は、始めの向きで最も上（同じ高さなら左）の端。尾は、顔から最も遠い端。残りの端は足先になる。 */
function getCatBody(cells: readonly PackingPuzzleCell[]): CatBody {
  const find = (row: number, column: number) =>
    cells.find((cell) => cell.row === row && cell.column === column);
  const listNeighbors = ({ row, column }: PackingPuzzleCell) =>
    (Object.keys(directionSteps) as Direction[]).flatMap((direction) => {
      const step = directionSteps[direction];
      const cell = find(row + step.row, column + step.column);
      return cell === undefined ? [] : [{ direction, cell }];
    });
  const isEnd = (cell: PackingPuzzleCell) => listNeighbors(cell).length === 1;
  const start = cells.find(isEnd) ?? cells[0]!;
  const visited = new Map<PackingPuzzleCell, BodyCell>([
    [start, { ...start, heading: null, distance: 0, isEnd: isEnd(start) }],
  ]);
  for (const [cell, { distance }] of visited) {
    for (const { direction, cell: next } of listNeighbors(cell)) {
      if (!visited.has(next)) {
        visited.set(next, {
          ...next,
          heading: direction,
          distance: distance + 1,
          isEnd: isEnd(next),
        });
      }
    }
  }
  const [face, ...rest] = [...visited.values()];
  const tail = rest.toSorted(
    (first, second) =>
      Number(second.isEnd) - Number(first.isEnd) ||
      second.distance - first.distance,
  )[0]!;
  return {
    face: face!,
    tail,
    paws: rest.filter((cell) => cell.isEnd && cell !== tail),
    back: rest.filter((cell) => cell !== tail),
  };
}

/** マスの境で体の縁に入る、短い折れ目。これでマスの数を数えられる。 */
function createCreasePath(cells: readonly PackingPuzzleCell[]): string {
  const occupied = new Set(cells.map(({ row, column }) => `${row},${column}`));
  const has = (row: number, column: number) => occupied.has(`${row},${column}`);
  const isInside = (x: number, y: number) =>
    has(y, x) && has(y - 1, x) && has(y, x - 1) && has(y - 1, x - 1);
  return cells
    .flatMap(({ row, column }) => [
      ...(has(row, column + 1)
        ? [
            isInside(column + 1, row) ? "" : `M${column + 1} ${row}v0.24`,
            isInside(column + 1, row + 1)
              ? ""
              : `M${column + 1} ${row + 1}v-0.24`,
          ]
        : []),
      ...(has(row + 1, column)
        ? [
            isInside(column, row + 1) ? "" : `M${column} ${row + 1}h0.24`,
            isInside(column + 1, row + 1)
              ? ""
              : `M${column + 1} ${row + 1}h-0.24`,
          ]
        : []),
    ])
    .join("");
}

const HEAD_PATH =
  "M.13 .13C.23 .13 .32 .19 .37 .25Q.5 .21 .63 .25C.68 .19 .77 .13 .87 .13C.88 .3 .9 .42 .9 .58C.9 .8 .73 .9 .5 .9C.27 .9 .1 .8 .1 .58C.1 .42 .12 .3 .13 .13Z";
const EARS_PATH = "M.18 .19L.31 .27L.18 .38ZM.82 .19L.69 .27L.82 .38Z";
const TAIL_PATH = "M.24 .8C.62 .96 .92 .72 .76 .44C.68 .3 .5 .3 .44 .42";
const TAIL_TIP_PATH = "M.72 .38C.64 .31 .5 .3 .44 .42";
const PATCH_PATH =
  "M-.5 -.12C-.46 -.5 -.1 -.56 .16 -.46C.5 -.4 .6 -.06 .46 .2C.34 .5 -.02 .4 -.2 .46C-.46 .5 -.56 .16 -.5 -.12Z";

const easing = "duration-200 ease-out motion-reduce:transition-none";
const partStyle = {
  transformBox: "fill-box",
  transformOrigin: "center",
} as const;

type CatFaceProps = {
  coat: Coat;
  clipId: string;
  lifted: boolean;
  placed: boolean;
  cleared: boolean;
};

function CatFace({ coat, clipId, lifted, placed, cleared }: CatFaceProps) {
  const { pattern, marks } = coat;
  const eyeScale = lifted ? "scale(1.3)" : placed ? "scale(1, 0.2)" : "none";
  const innerLine = coat.innerLine ?? coat.line;
  return (
    <>
      <path d={HEAD_PATH} fill={coat.body} />
      <g clipPath={`url(#${clipId})`}>
        {pattern === "point" && (
          <>
            <path d="M0 0H.4L.12 .46ZM1 0H.6L.88 .46Z" fill={marks[0]} />
            <ellipse cx={0.5} cy={0.64} rx={0.33} ry={0.25} fill={marks[0]} />
          </>
        )}
        {pattern === "patches" && (
          <>
            <path d="M0 0H.47Q.48 .46 .43 .62Q.24 .76 0 .72Z" fill={marks[0]} />
            <path
              d="M1 0H.53Q.52 .46 .57 .62Q.76 .76 1 .72Z"
              fill={marks[1] ?? marks[0]}
            />
          </>
        )}
        {coat.muzzle !== null && (
          <ellipse cx={0.5} cy={0.8} rx={0.24} ry={0.17} fill={coat.muzzle} />
        )}
        {pattern === "stripes" && (
          <path
            d="M.5 .2V.39M.39 .24V.35M.61 .24V.35"
            stroke={marks[0]}
            strokeWidth={0.06}
            strokeLinecap="round"
          />
        )}
      </g>
      <path d={EARS_PATH} fill={colors.earInside} />
      <path
        d={HEAD_PATH}
        fill="none"
        stroke={innerLine}
        strokeWidth={0.045}
        strokeLinejoin="round"
      />
      {[0.31, 0.69].map((x, index) => (
        <g key={x}>
          <g
            className={cn(
              "transition-[transform,opacity]",
              easing,
              placed && "opacity-0",
            )}
            style={{ ...partStyle, transform: eyeScale }}
          >
            <circle
              cx={x}
              cy={0.56}
              r={0.105}
              fill={coat.eye}
              stroke={colors.pupil}
              strokeWidth={0.03}
            />
            <ellipse
              cx={x}
              cy={0.56}
              rx={lifted ? 0.075 : 0.05}
              ry={0.08}
              fill={colors.pupil}
            />
            <circle cx={x - 0.03} cy={0.52} r={0.026} fill={colors.glint} />
          </g>
          {[
            // 細めた目と、眠った目。
            { d: `M${x - 0.1} .6q.1 -.13 .2 0`, shown: placed && !cleared },
            { d: `M${x - 0.1} .54q.1 .13 .2 0`, shown: placed && cleared },
          ].map(({ d, shown }) => (
            <path
              key={d}
              d={d}
              className={cn(
                "transition-opacity",
                easing,
                shown ? "opacity-100" : "opacity-0",
              )}
              fill="none"
              stroke={coat.lids?.[index] ?? coat.faceLine}
              strokeWidth={0.055}
              strokeLinecap="round"
            />
          ))}
        </g>
      ))}
      <path
        d="M.455 .67H.545L.5 .725Z"
        fill={colors.earInside}
        stroke={coat.faceLine}
        strokeWidth={0.025}
        strokeLinejoin="round"
      />
      <path
        d="M.42 .77q.04 .045 .08 0q.04 .045 .08 0M.23 .7L.13 .68M.23 .76L.14 .78M.77 .7L.87 .68M.77 .76L.86 .78"
        fill="none"
        stroke={coat.faceLine}
        strokeWidth={0.028}
        strokeLinecap="round"
      />
    </>
  );
}

const BODY_INSET = 0.16;
const BODY_CORNER_RADIUS = 0.1;
const LINE_WIDTH = 0.05;
/** 体の外周の、マスの境からの引っ込み。置くと箱に合わせて広がり、隣とくっつく。 */
const LOOSE_INSET = 0.055;
const SETTLED_INSET = 0;

/** 始めの向きで描いた猫を、今の向きの四角へ合わせて回す。 */
function getTurnTransform(
  { rowCount, columnCount }: PackingPuzzleShape,
  turns: number,
): string | undefined {
  switch (turns) {
    case 1:
      return `translate(${rowCount} 0) rotate(90)`;
    case 2:
      return `translate(${columnCount} ${rowCount}) rotate(180)`;
    case 3:
      return `translate(0 ${columnCount}) rotate(270)`;
    default:
      return undefined;
  }
}

function Cat({
  shape,
  cellPx,
  variant,
  rotation,
  lifted,
  placed,
  cleared,
  pressableByShape,
}: WorldPieceProps) {
  const id = useId();
  const base = rotatePackingPuzzleShape(shape, (4 - rotation) % 4);
  const { face, tail, paws, back } = getCatBody(base.cells);
  const coat = coats[variant % coats.length]!;
  const { pattern, marks } = coat;
  const innerLine = coat.innerLine ?? coat.line;
  const inset = placed ? SETTLED_INSET : LOOSE_INSET;
  const outerWidth = (BODY_INSET - inset) * 2;
  const bodyPath = createRoundedOutlinePath(
    base.cells,
    BODY_INSET,
    BODY_CORNER_RADIUS,
  );
  const shadowPath = createRoundedOutlinePath(
    shape.cells,
    BODY_INSET,
    BODY_CORNER_RADIUS,
  );
  const tailTransform = `translate(${tail.column} ${tail.row}) rotate(${outwardAngles[tail.heading ?? "down"]} 0.5 0.5)`;
  return (
    <svg
      aria-hidden="true"
      className="block overflow-visible"
      width={shape.columnCount * cellPx}
      height={shape.rowCount * cellPx}
      viewBox={`0 0 ${shape.columnCount} ${shape.rowCount}`}
    >
      <defs>
        <clipPath id={`${id}body`}>
          <path
            d={createRoundedOutlinePath(base.cells, inset + LINE_WIDTH, 0.16)}
          />
        </clipPath>
        <clipPath id={`${id}head`}>
          <path d={HEAD_PATH} />
        </clipPath>
      </defs>
      <path
        d={shadowPath}
        className={cn(
          "pointer-events-none transition-[transform,opacity]",
          easing,
          placed && "opacity-0",
        )}
        style={{
          transform: lifted
            ? "translate(0.13px, 0.2px)"
            : placed
              ? "none"
              : "translate(0.045px, 0.07px)",
        }}
        fill={colors.shadow}
        stroke={colors.shadow}
        strokeWidth={outerWidth}
        strokeLinejoin="round"
        paintOrder="stroke"
      />
      <g transform={getTurnTransform(base, rotation)}>
        <path
          d={bodyPath}
          className="pointer-events-none hidden group-focus-visible/cookie:inline"
          fill="none"
          stroke={colors.focus}
          strokeWidth={outerWidth + 0.16}
          strokeLinejoin="round"
        />
        <path
          d={bodyPath}
          className={cn(
            "transition-[stroke-width]",
            easing,
            pressableByShape && "pointer-events-auto",
          )}
          style={{ strokeWidth: outerWidth }}
          fill={coat.line}
          stroke={coat.line}
          strokeLinejoin="round"
        />
        <g className="pointer-events-none">
          <path
            d={bodyPath}
            className={cn("transition-[stroke-width]", easing)}
            style={{ strokeWidth: outerWidth - LINE_WIDTH * 2 }}
            fill={coat.body}
            stroke={coat.body}
            strokeLinejoin="round"
          />
          <g clipPath={`url(#${id}body)`}>
            {pattern === "patches" &&
              [...back, tail]
                .filter((_, index) => index % 2 === 0)
                .map(({ row, column }, index) => (
                  <path
                    key={`${row},${column}`}
                    d={PATCH_PATH}
                    transform={`translate(${column + 0.5} ${row + 0.5}) rotate(${index * 110}) scale(0.64)`}
                    fill={marks[index % marks.length]}
                  />
                ))}
            {pattern === "stripes" &&
              back.map(({ row, column, heading }) => (
                <path
                  key={`${row},${column}`}
                  d="M.2 .26Q.5 .4 .8 .26M.2 .68Q.5 .82 .8 .68"
                  transform={`translate(${column} ${row}) rotate(${outwardAngles[heading ?? "down"]} 0.5 0.5)`}
                  fill="none"
                  stroke={marks[0]}
                  strokeWidth={0.11}
                  strokeLinecap="round"
                />
              ))}
            <path
              d={createCreasePath(base.cells)}
              stroke={innerLine}
              strokeWidth={0.05}
              strokeLinecap="round"
            />
          </g>
          {paws.map(({ row, column, heading }) => (
            <g
              key={`${row},${column}`}
              transform={`translate(${column} ${row}) rotate(${outwardAngles[heading ?? "down"]} 0.5 0.5)`}
              stroke={innerLine}
              strokeWidth={0.04}
              strokeLinecap="round"
            >
              <path
                d="M.16 .84V.7a.15 .15 0 0 1 .3 0V.84ZM.54 .84V.7a.15 .15 0 0 1 .3 0V.84Z"
                fill={coat.paw}
                strokeLinejoin="round"
              />
              <path d="M.31 .84V.74M.69 .84V.74" />
            </g>
          ))}
          <g
            transform={tailTransform}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={TAIL_PATH} stroke={innerLine} strokeWidth={0.24} />
            <path
              d={TAIL_PATH}
              stroke={pattern === "point" ? marks[0] : coat.body}
              strokeWidth={0.155}
            />
            <path d={TAIL_TIP_PATH} stroke={coat.tailTip} strokeWidth={0.155} />
          </g>
          <g transform={`translate(${face.column} ${face.row})`}>
            <CatFace
              coat={coat}
              clipId={`${id}head`}
              lifted={lifted}
              placed={placed}
              cleared={cleared}
            />
          </g>
        </g>
      </g>
    </svg>
  );
}

function RoomFloor() {
  const id = useId();
  return (
    <svg aria-hidden="true" className="absolute inset-0 size-full">
      <defs>
        <pattern id={id} width={100} height={132} patternUnits="userSpaceOnUse">
          <path d="M0 131H100" stroke={colors.floorSeam} strokeWidth={1.5} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={colors.floor} />
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** 段ボールの切り口の波。`length` を割り切る幅で並べる。 */
function createFlutePath(length: number): string {
  const count = Math.round(length / 0.15);
  const width = length / count;
  return `M0 0${Array.from(
    { length: count },
    (_, index) =>
      `q${formatLength(width / 2)} ${index % 2 === 0 ? -0.16 : 0.16} ${formatLength(width)} 0`,
  ).join("")}`;
}

function YarnBall({ row, column }: PackingPuzzleCell) {
  return (
    <g transform={`translate(${column} ${row})`}>
      <circle cx={0.54} cy={0.56} r={0.36} fill={colors.shadow} />
      <circle cx={0.5} cy={0.5} r={0.36} fill={colors.yarn} />
      <path
        d="M.2 .34Q.46 .3 .66 .8M.32 .2Q.62 .3 .8 .66M.16 .52Q.34 .52 .46 .84"
        fill="none"
        stroke={colors.yarnLine}
        strokeWidth={0.045}
        strokeLinecap="round"
      />
      <path
        d="M.52 .17Q.74 .3 .84 .46"
        fill="none"
        stroke={colors.yarnLight}
        strokeWidth={0.05}
        strokeLinecap="round"
      />
      <path
        d="M.72 .77Q.82 .9 .92 .82"
        fill="none"
        stroke={colors.yarn}
        strokeWidth={0.05}
        strokeLinecap="round"
      />
    </g>
  );
}

function CardboardBox({ frame, x, y, cellPx, rim }: WorldFrameProps) {
  const { rowCount, columnCount, openCells } = frame;
  const r = rim / cellPx;
  const width = columnCount + r * 2;
  const height = rowCount + r * 2;
  const yarnCells = openCells.flatMap((open, index) =>
    open
      ? []
      : [
          {
            row: Math.floor(index / columnCount),
            column: index % columnCount,
          },
        ],
  );
  const stitches = listPackingPuzzleOpenCells(frame)
    .flatMap(({ row, column }) => [
      isPackingPuzzleOpenCell(frame, { row, column: column + 1 })
        ? `M${column + 1} ${row + 0.07}v0.86`
        : "",
      isPackingPuzzleOpenCell(frame, { row: row + 1, column })
        ? `M${column + 0.07} ${row + 1}h0.86`
        : "",
    ])
    .join("");
  const walls = [
    {
      key: "top",
      length: width - 0.08,
      transform: `translate(${-r + 0.04} ${-r / 2})`,
    },
    {
      key: "bottom",
      length: width - 0.08,
      transform: `translate(${-r + 0.04} ${rowCount + r / 2})`,
    },
    {
      key: "left",
      length: rowCount,
      transform: `translate(${-r / 2} 0) rotate(90)`,
    },
    {
      key: "right",
      length: rowCount,
      transform: `translate(${columnCount + r / 2} 0) rotate(90)`,
    },
  ];
  return (
    <svg
      aria-hidden="true"
      className="absolute overflow-visible"
      style={{
        left: x - rim,
        top: y - rim,
        width: width * cellPx,
        height: height * cellPx,
      }}
      viewBox={`${-r} ${-r} ${width} ${height}`}
    >
      <rect
        x={-r + 0.1}
        y={-r + 0.15}
        width={width}
        height={height}
        rx={0.06}
        fill={colors.shadow}
      />
      <rect
        x={-r}
        y={-r}
        width={width}
        height={height}
        rx={0.05}
        fill={colors.cardDark}
      />
      {walls.map(({ key, length, transform }) => (
        <g key={key} transform={transform}>
          <rect
            x={0}
            y={-r / 2 + 0.035}
            width={length}
            height={r - 0.07}
            fill={colors.cardLight}
          />
          <path
            d={createFlutePath(length)}
            fill="none"
            stroke={colors.cardDark}
            strokeWidth={0.045}
          />
        </g>
      ))}
      {[-r, rowCount].map((top) => (
        <rect
          key={top}
          x={columnCount / 2 - 0.55}
          y={top}
          width={1.1}
          height={r}
          fill={colors.tape}
          fillOpacity={0.92}
        />
      ))}
      <rect width={columnCount} height={rowCount} fill={colors.bed} />
      <path
        d={stitches}
        stroke={colors.bedStitch}
        strokeWidth={0.04}
        strokeDasharray="0.1 0.052"
      />
      {yarnCells.length > 0 && (
        <path
          d={createStraightOutlinePath(yarnCells, 0)}
          fillRule="evenodd"
          fill={colors.cardInside}
        />
      )}
      {yarnCells.map((cell) => (
        <YarnBall key={`${cell.row},${cell.column}`} {...cell} />
      ))}
      <path
        d={`M0 0H${columnCount}V0.1H0.08V${rowCount}H0Z`}
        fill={colors.bedShade}
      />
    </svg>
  );
}

function Cushion({ x, y, width, height }: WorldTrayProps) {
  return (
    <svg
      aria-hidden="true"
      className="absolute overflow-visible"
      style={{ left: x, top: y, width, height }}
    >
      <rect
        x={3}
        y={5}
        width={width}
        height={height}
        rx={22}
        fill={colors.shadow}
      />
      <rect width={width} height={height} rx={22} fill={colors.cushionEdge} />
      <rect
        x={3}
        y={3}
        width={width - 6}
        height={height - 6}
        rx={19}
        fill={colors.cushion}
      />
      <rect
        x={7}
        y={7}
        width={width - 14}
        height={height - 14}
        rx={15}
        fill="none"
        stroke={colors.cushionStitch}
        strokeWidth={1.5}
        strokeDasharray="6 4"
      />
    </svg>
  );
}

/** 灯りが少し落ち、眠った猫たちに薄い毛布が掛かる。 */
function Bedtime({ frame, x, y, cellPx, rim, closing }: WorldCoverProps) {
  const { rowCount, columnCount } = frame;
  const r = rim / cellPx;
  const width = columnCount + r * 2;
  const height = rowCount + r * 2;
  const top = rowCount * 0.42;
  const listWaves = (sign: 1 | -1) =>
    [1, -1, 1, -1]
      .map(
        (side) =>
          `q${formatLength((sign * columnCount) / 8)} ${side * sign * 0.16} ${formatLength((sign * columnCount) / 4)} 0`,
      )
      .join("");
  const hemEdge = `M0 ${top}${listWaves(1)}`;
  const appear = closing && "motion-safe:animate-in motion-safe:fade-in-0";
  return (
    <svg
      aria-hidden="true"
      className="absolute overflow-visible"
      style={{
        left: x - rim,
        top: y - rim,
        width: width * cellPx,
        height: height * cellPx,
      }}
      viewBox={`${-r} ${-r} ${width} ${height}`}
    >
      <rect
        x={-r}
        y={-r}
        width={width}
        height={height}
        rx={0.05}
        fill={colors.dusk}
        className={cn(appear, "duration-300")}
      />
      <g
        className={cn(
          appear,
          "duration-300 ease-out motion-safe:slide-in-from-top-[0.6px] motion-safe:zoom-in-105",
        )}
      >
        <path
          d={`${hemEdge}V${rowCount}H0Z`}
          fill={colors.gauze}
          fillOpacity={0.5}
        />
        <path
          d={`${hemEdge}v.4${listWaves(-1)}Z`}
          transform="translate(0.05 0.1)"
          fill={colors.shadow}
        />
        <path
          d={`${hemEdge}v.4${listWaves(-1)}Z`}
          fill={colors.gauzeHem}
          fillOpacity={0.94}
        />
        <path
          d={hemEdge}
          transform="translate(0 0.2)"
          fill="none"
          stroke={colors.gauzeStitch}
          strokeWidth={0.05}
          strokeDasharray="0.14 0.1"
        />
      </g>
      {[
        { size: 0.3, right: 0, up: 0.1 },
        { size: 0.42, right: 0.45, up: 0.6 },
        { size: 0.56, right: 1.05, up: 1.25 },
      ].map(({ size, right, up }, index) => (
        <g
          key={size}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn(
            appear,
            "fill-mode-backwards duration-200 motion-safe:slide-in-from-bottom-[0.3px]",
          )}
          style={{ animationDelay: closing ? `${index * 50}ms` : undefined }}
        >
          {[
            { color: colors.breathEdge, lineWidth: 0.2 },
            { color: colors.breath, lineWidth: 0.1 },
          ].map(({ color, lineWidth }) => (
            <path
              key={color}
              d={`M${columnCount * 0.6 + right} ${top - up - size}h${size}l${-size} ${size}h${size}`}
              stroke={color}
              strokeWidth={lineWidth}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}

export const world: PrototypeWorld = {
  Ground: memo(RoomFloor),
  Frame: memo(CardboardBox),
  Tray: memo(Cushion),
  Piece: memo(Cat),
  Cover: memo(Bedtime),
};
