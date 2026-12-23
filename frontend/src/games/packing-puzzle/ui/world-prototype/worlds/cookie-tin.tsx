import { memo, type ReactNode, useId, useLayoutEffect, useRef } from "react";

import {
  isPackingPuzzleOpenCell,
  listPackingPuzzleOpenCells,
  type PackingPuzzleFrame,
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
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const marble = { base: "#e4e9ed", cloud: "#eaeef1", vein: "#d7dee4" };
const tin = {
  body: "#7b2639",
  bodyLight: "#a14257",
  gold: "#d9ad5b",
  paper: "#fcf5e4",
  paperFold: "#e4d3ae",
  crease: "#dccaa3",
  wallShade: "rgb(110 75 35 / 0.16)",
};
const cup = {
  mat: "#e0cda8",
  pleat: "#b59573",
  pleatDark: "#987858",
  inside: "#7f6248",
  ball: "#eadfcb",
  ballShade: "#cdbb9f",
  ballLight: "#f3ead9",
};
const rack = { wire: "#b48a58", wireShade: "rgb(60 50 50 / 0.18)" };
const parchment = {
  sheet: "#f3e7cf",
  crinkle: "#eddfc2",
  curl: "#dfcba2",
  crumb: "#c99955",
};
const wrap = {
  tissue: "rgb(255 251 240 / 0.5)",
  tissueFacet: "rgb(255 255 255 / 0.2)",
  tissueEdge: "rgb(255 255 255 / 0.9)",
  band: "#7b2639",
  bandGold: "#d9ad5b",
  seal: "#e2b763",
  sealDark: "#b98838",
  sealLight: "#f3d793",
};
const SHADOW = "rgb(58 40 32 / 0.26)";
const FOCUS = "#1d4fa3";

type Point = readonly [x: number, y: number];

function parseLoops(path: string): Point[][] {
  return path
    .split("Z")
    .filter((loop) => loop !== "")
    .map((loop) =>
      loop
        .slice(1)
        .split("L")
        .map((pair) => {
          const [x, y] = pair.split(" ").map(Number);
          return [x!, y!] as const;
        }),
    );
}

/** 辺は真っすぐのまま、角だけを丸めた外周。くぼんだ角は、隣の角が入り込めるよう小さく丸める。 */
function createSablePath(
  cells: readonly PackingPuzzleCell[],
  inset: number,
  radius: number,
): string {
  return parseLoops(createStraightOutlinePath(cells, inset))
    .map((loop) => {
      const corners = loop.map(([x, y], index) => {
        const [previousX, previousY] = loop.at(index - 1)!;
        const [nextX, nextY] = loop[(index + 1) % loop.length]!;
        const before = [Math.sign(x - previousX), Math.sign(y - previousY)];
        const after = [Math.sign(nextX - x), Math.sign(nextY - y)];
        const convex = before[0]! * after[1]! - before[1]! * after[0]! > 0;
        const r = convex ? radius : radius * 0.5;
        const from = `${x - before[0]! * r} ${y - before[1]! * r}`;
        const to = `${x + after[0]! * r} ${y + after[1]! * r}`;
        return `${from}Q${x} ${y} ${to}`;
      });
      return `M${corners.join("L")}Z`;
    })
    .join("");
}

/** 回す前の形の座標を、今の向きの座標へ移す。生地の模様を形と一緒に回すために使う。 */
function getTurnMatrix(
  { rowCount, columnCount }: PackingPuzzleShape,
  rotation: number,
): string {
  switch (rotation % 4) {
    case 1:
      return `matrix(0 1 -1 0 ${columnCount} 0)`;
    case 2:
      return `matrix(-1 0 0 -1 ${columnCount} ${rowCount})`;
    case 3:
      return `matrix(0 -1 1 0 0 ${rowCount})`;
    default:
      return "matrix(1 0 0 1 0 0)";
  }
}

/** 1マスの中に散らす粒の位置と向き。タイルの端にかからない所に置く。 */
const grains = [
  [0.2, 0.22, 20],
  [0.62, 0.16, 80],
  [0.84, 0.4, 140],
  [0.36, 0.42, 110],
  [0.16, 0.66, 60],
  [0.68, 0.64, 10],
  [0.42, 0.84, 160],
  [0.86, 0.86, 45],
] as const;

function Grains({
  color,
  rx,
  ry = rx,
  every = 1,
  from = 0,
}: {
  color: string;
  rx: number;
  ry?: number;
  every?: number;
  from?: number;
}) {
  return grains
    .filter((_, index) => index % every === from)
    .map(([x, y, angle]) => (
      <ellipse
        key={`${x},${y}`}
        rx={rx}
        ry={ry}
        transform={`translate(${x} ${y}) rotate(${angle})`}
        fill={color}
      />
    ));
}

type Dough = {
  /** 焼き色の付いた縁。形の外周をいちばん先に見せる濃い色にする。 */
  edge: string;
  baked: string;
  bakedLight: string;
  face: string;
  /** 1マスに1つの、生地に空けた空気穴か、のせた木の実。 */
  mark: { type: "hole" | "almond" | "petal"; color: string };
  /** 1マスで繰り返す模様。 */
  pattern: ReactNode;
};

const golden = { edge: "#8c4d1f", baked: "#dc9c4e", bakedLight: "#f0c27e" };
const dark = { edge: "#371d13", baked: "#5c3423", bakedLight: "#86563c" };

const doughs: readonly Dough[] = [
  // プレーン
  {
    ...golden,
    face: "#f5d89a",
    mark: { type: "hole", color: "#c98f47" },
    pattern: <Grains color="#ebc67c" rx={0.035} />,
  },
  // ココア
  {
    ...dark,
    face: "#7c4b34",
    mark: { type: "hole", color: "#43241a" },
    pattern: <Grains color="#93604a" rx={0.03} />,
  },
  // いちご
  {
    ...golden,
    face: "#ee9ca1",
    mark: { type: "hole", color: "#bb5563" },
    pattern: <Grains color="#d3596b" rx={0.045} ry={0.03} every={2} />,
  },
  // 抹茶
  {
    ...golden,
    edge: "#7c5a26",
    face: "#a9bb62",
    mark: { type: "hole", color: "#66782f" },
    pattern: <Grains color="#8da04a" rx={0.032} />,
  },
  // 砂糖がけ
  {
    ...golden,
    face: "#cbe3e8",
    mark: { type: "petal", color: "#d8748a" },
    pattern: null,
  },
  // 市松
  {
    ...golden,
    face: "#f5dcab",
    mark: { type: "hole", color: "transparent" },
    pattern: <path d="M0 0H0.5V0.5H0ZM0.5 0.5H1V1H0.5Z" fill="#b07c55" />,
  },
  // ブルーベリーの渦
  {
    ...golden,
    edge: "#80503a",
    face: "#d9c6e4",
    mark: { type: "hole", color: "transparent" },
    pattern: (
      <path
        d="M-0.25 0.25Q0 0 0.25 0.25T0.75 0.25T1.25 0.25M-0.25 0.75Q0 0.5 0.25 0.75T0.75 0.75T1.25 0.75"
        fill="none"
        stroke="#b093cf"
        strokeWidth={0.2}
      />
    ),
  },
  // キャラメルとアーモンド
  {
    ...golden,
    edge: "#7e4117",
    baked: "#b0641f",
    bakedLight: "#d99040",
    face: "#cf8030",
    mark: { type: "almond", color: "#fae6c1" },
    pattern: null,
  },
  // レモン
  {
    ...golden,
    face: "#fae462",
    mark: { type: "hole", color: "#c39a1c" },
    pattern: <Grains color="#fff6bd" rx={0.05} ry={0.025} />,
  },
  // オレンジのチョコがけ
  {
    ...golden,
    edge: "#8e4b1e",
    face: "#f4ae6b",
    mark: { type: "hole", color: "transparent" },
    pattern: (
      <path
        d="M-0.1 0.6L0.6 -0.1M-0.1 1.1L1.1 -0.1M0.4 1.1L1.1 0.4"
        stroke="#a25a2c"
        strokeWidth={0.09}
      />
    ),
  },
  // 紅茶
  {
    ...golden,
    edge: "#80562f",
    face: "#d3b48c",
    mark: { type: "hole", color: "#8d6a45" },
    pattern: <Grains color="#5d4229" rx={0.045} ry={0.016} />,
  },
  // 黒ごま
  {
    ...golden,
    edge: "#594a40",
    baked: "#a08d7c",
    bakedLight: "#c5b5a4",
    face: "#c3bbb0",
    mark: { type: "hole", color: "transparent" },
    pattern: <Grains color="#38322f" rx={0.055} ry={0.03} />,
  },
];

function Mark({
  mark: { type, color },
  cell: { row, column },
}: {
  mark: Dough["mark"];
  cell: PackingPuzzleCell;
}) {
  const angle = (row * 67 + column * 41) % 180;
  const place = `translate(${column + 0.5} ${row + 0.5})`;
  if (type === "hole") {
    return <circle r={0.055} transform={place} fill={color} />;
  }
  return type === "almond" ? (
    <g transform={`${place} rotate(${angle})`}>
      <path
        d="M-0.25 0Q-0.1 -0.17 0.12 -0.12Q0.22 -0.08 0.25 0Q0.22 0.08 0.12 0.12Q-0.1 0.17 -0.25 0Z"
        fill={color}
        stroke="#8d4d1b"
        strokeWidth={0.035}
      />
      <path d="M-0.13 0H0.14" stroke="#dcb880" strokeWidth={0.03} />
    </g>
  ) : (
    <path
      d="M-0.1 -0.02L-0.02 -0.09L0.09 -0.05L0.08 0.06L-0.04 0.08Z"
      transform={`${place} rotate(${angle})`}
      fill={color}
    />
  );
}

const PRESS_DELAY_MS = 90;
const PRESS_MS = 240;
/** 押し込まれて、生地の厚みぶん沈む。 */
const pressKeyframes: Keyframe[] = [
  { transform: "scale(1.045)" },
  { transform: "scale(0.965)", offset: 0.45 },
  { transform: "scale(1)" },
];

function SablePiece({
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
  const bodyRef = useRef<SVGGElement>(null);
  const wasPlacedRef = useRef(placed);
  const { rowCount, columnCount, cells } = shape;
  const dough = doughs[variant % doughs.length]!;
  const matrix = getTurnMatrix(shape, rotation);
  const baseCells = rotatePackingPuzzleShape(
    shape,
    (4 - (rotation % 4)) % 4,
  ).cells;
  const edgePath = createSablePath(cells, 0, 0.16);
  const bakedPath = createSablePath(cells, 0.055, 0.14);
  const facePath = createSablePath(cells, 0.12, 0.12);
  const moves =
    "transition-transform duration-150 ease-out motion-reduce:transition-none";

  useLayoutEffect(() => {
    const wasPlaced = wasPlacedRef.current;
    wasPlacedRef.current = placed;
    const body = bodyRef.current;
    if (
      !placed ||
      wasPlaced ||
      typeof body?.animate !== "function" ||
      prefersReducedMotion()
    ) {
      return;
    }
    const press = body.animate(pressKeyframes, {
      duration: PRESS_MS,
      delay: PRESS_DELAY_MS,
      easing: MOTION_EASING.standard,
    });
    return () => press.cancel();
  }, [placed]);

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none block overflow-visible"
      width={columnCount * cellPx}
      height={rowCount * cellPx}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <defs>
        <pattern
          id={`${id}dough`}
          width={1}
          height={1}
          patternUnits="userSpaceOnUse"
          patternTransform={matrix}
        >
          <rect width={1} height={1} fill={dough.face} />
          {dough.pattern}
        </pattern>
        <pattern
          id={`${id}sugar`}
          width={1}
          height={1}
          patternUnits="userSpaceOnUse"
          patternTransform={`${matrix} rotate(90)`}
        >
          <Grains color="#ffffff" rx={0.024} />
          <g transform="translate(1 0.06) scale(-1 0.9)">
            <Grains color="#ffffff" rx={0.018} />
          </g>
          <g transform="translate(0.06 1) scale(0.94 -1)">
            <Grains color="#ffffff" rx={0.02} />
          </g>
        </pattern>
      </defs>
      <path
        d={edgePath}
        fill={SHADOW}
        stroke={SHADOW}
        strokeWidth={placed ? 0.09 : 0}
        className={moves}
        style={{
          transform: lifted
            ? "translate(0.2px, 0.28px)"
            : placed
              ? "translate(0px, 0px)"
              : "translate(0.09px, 0.12px)",
        }}
      />
      <g ref={bodyRef} className="origin-center [transform-box:fill-box]">
        <g className="hidden group-focus-visible/cookie:inline">
          <path
            d={edgePath}
            fill="none"
            stroke="#ffffff"
            strokeWidth={0.34}
            strokeLinejoin="round"
          />
          <path
            d={edgePath}
            fill="none"
            stroke={FOCUS}
            strokeWidth={0.2}
            strokeLinejoin="round"
          />
        </g>
        {/* 生地の厚み。缶に収まると、隣と触れて見えなくなる。 */}
        <path
          d={edgePath}
          fill={dough.edge}
          className={moves}
          style={{
            transform: placed
              ? "translate(0px, 0px)"
              : "translate(0.04px, 0.06px)",
          }}
        />
        <path
          d={edgePath}
          fill={dough.edge}
          style={pressableByShape ? { pointerEvents: "auto" } : undefined}
        />
        <path
          d={bakedPath}
          transform="translate(-0.018 -0.022)"
          fill={dough.bakedLight}
        />
        <path d={bakedPath} fill={dough.baked} />
        <path d={facePath} fill={`url(#${id}dough)`} />
        <g transform={matrix}>
          {baseCells.map((cell) => (
            <Mark
              key={`${cell.row},${cell.column}`}
              mark={dough.mark}
              cell={cell}
            />
          ))}
        </g>
        <path
          d={bakedPath}
          fill={`url(#${id}sugar)`}
          className="transition-opacity duration-300 motion-reduce:transition-none"
          style={{
            opacity: cleared ? 0.9 : 0,
            transitionDelay: cleared ? `${120 + variant * 25}ms` : "0ms",
          }}
        />
      </g>
    </svg>
  );
}

const PLEAT_COUNT = 18;

function createPleatedCirclePath(
  count: number,
  outer: number,
  inner: number,
): string {
  const points = Array.from({ length: count * 2 }, (_, index) => {
    const angle = (Math.PI * index) / count;
    const radius = index % 2 === 0 ? outer : inner;
    return `${(Math.cos(angle) * radius).toFixed(3)} ${(Math.sin(angle) * radius).toFixed(3)}`;
  });
  return `M${points.join("L")}Z`;
}

const cupPath = createPleatedCirclePath(PLEAT_COUNT, 0.475, 0.43);
const cupPleats = Array.from({ length: PLEAT_COUNT }, (_, index) => {
  const angle = (Math.PI * (index * 2 + 1)) / PLEAT_COUNT;
  const [x, y] = [Math.cos(angle), Math.sin(angle)];
  return `M${(x * 0.33).toFixed(3)} ${(y * 0.33).toFixed(3)}L${(x * 0.43).toFixed(3)} ${(y * 0.43).toFixed(3)}`;
}).join("");

/** 茶色の紙カップに入った、粉砂糖をまぶした丸い菓子。 */
function SnowballCup({ row, column }: PackingPuzzleCell) {
  return (
    <g transform={`translate(${column + 0.5} ${row + 0.5})`}>
      <path d={cupPath} transform="translate(0.02 0.03)" fill={SHADOW} />
      <path d={cupPath} fill={cup.pleat} />
      <path d={cupPleats} stroke={cup.pleatDark} strokeWidth={0.03} />
      <circle r={0.34} fill={cup.inside} />
      <circle r={0.285} fill={cup.ballShade} />
      <circle cx={-0.02} cy={-0.025} r={0.25} fill={cup.ball} />
      <circle cx={-0.08} cy={-0.09} r={0.1} fill={cup.ballLight} />
    </g>
  );
}

const TIN_CORNER_CELLS = 0.34;
const TIN_BODY_CELLS = 0.11;
const TIN_GOLD_CELLS = 0.035;

function listFilledCells({ columnCount, openCells }: PackingPuzzleFrame) {
  return openCells.flatMap((open, index) =>
    open
      ? []
      : [{ row: Math.floor(index / columnCount), column: index % columnCount }],
  );
}

function LinedTin({ frame, x, y, cellPx, rim }: WorldFrameProps) {
  const { rowCount, columnCount } = frame;
  const rimCells = rim / cellPx;
  const width = columnCount + rimCells * 2;
  const height = rowCount + rimCells * 2;
  const filledCells = listFilledCells(frame);
  const creases = listPackingPuzzleOpenCells(frame)
    .flatMap(({ row, column }) => [
      isPackingPuzzleOpenCell(frame, { row, column: column + 1 })
        ? `M${column + 1} ${row}v1`
        : "",
      isPackingPuzzleOpenCell(frame, { row: row + 1, column })
        ? `M${column} ${row + 1}h1`
        : "",
    ])
    .join("");
  const paperInset = TIN_BODY_CELLS + TIN_GOLD_CELLS;
  const paperBand = rimCells - paperInset;
  const shell = (inset: number) => ({
    x: -rimCells + inset,
    y: -rimCells + inset,
    width: width - inset * 2,
    height: height - inset * 2,
    rx: Math.max(0.04, TIN_CORNER_CELLS - inset),
  });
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
      viewBox={`${-rimCells} ${-rimCells} ${width} ${height}`}
    >
      <rect {...shell(0)} transform="translate(0.1 0.14)" fill={SHADOW} />
      <rect {...shell(0)} fill={tin.body} />
      <rect
        {...shell(0.035)}
        fill="none"
        stroke={tin.bodyLight}
        strokeWidth={0.03}
      />
      <rect {...shell(TIN_BODY_CELLS)} fill={tin.gold} />
      <rect {...shell(paperInset)} fill={tin.paper} />
      {/* 缶の壁に沿って立ち上がる薄紙のひだ。 */}
      <rect
        {...shell(paperInset + paperBand / 2)}
        fill="none"
        stroke={tin.paperFold}
        strokeWidth={paperBand}
        strokeDasharray="0.05 0.15"
      />
      <rect width={columnCount} height={rowCount} fill={tin.paper} />
      <path d={creases} stroke={tin.crease} strokeWidth={0.035} />
      <path
        d={`M0 0H${columnCount}V0.07H0.06V${rowCount}H0Z`}
        fill={tin.wallShade}
      />
      {filledCells.length > 0 && (
        <path
          d={createSablePath(filledCells, 0, 0.1)}
          fillRule="evenodd"
          fill={cup.mat}
        />
      )}
      {filledCells.map((cell) => (
        <SnowballCup key={`${cell.row},${cell.column}`} {...cell} />
      ))}
    </svg>
  );
}

const RACK_WIRE_GAP_PX = 13;
const PAPER_INSET_PX = 7;
const PAPER_CURL_PX = 20;

/** 紙の上のかけら。幅と高さに対する割合で置く。 */
const crumbs = [
  [0.035, 0.12, 2.2],
  [0.05, 0.16, 1.3],
  [0.95, 0.62, 2],
  [0.965, 0.55, 1.2],
  [0.06, 0.9, 1.6],
] as const;

function CoolingRack({ x, y, width, height }: WorldTrayProps) {
  const wireCount = Math.max(2, Math.round((width - 20) / RACK_WIRE_GAP_PX));
  const wireGap = (width - 20) / wireCount;
  const wires = Array.from(
    { length: wireCount + 1 },
    (_, index) => `M${10 + index * wireGap} 1V${height - 1}`,
  ).join("");
  const left = PAPER_INSET_PX;
  const top = PAPER_INSET_PX;
  const right = width - PAPER_INSET_PX;
  const bottom = height - PAPER_INSET_PX;
  const paper = `M${left} ${top}H${right}V${bottom - PAPER_CURL_PX}L${right - PAPER_CURL_PX} ${bottom}H${left}Z`;
  return (
    <svg
      aria-hidden="true"
      className="absolute overflow-visible"
      style={{ left: x, top: y, width, height }}
    >
      <g fill="none" strokeLinecap="round">
        <g transform="translate(3 4)" stroke={rack.wireShade}>
          <path d={wires} strokeWidth={2} />
          <rect
            x={1.5}
            y={1.5}
            width={width - 3}
            height={height - 3}
            rx={10}
            strokeWidth={3}
          />
        </g>
        <g stroke={rack.wire}>
          <path d={wires} strokeWidth={2} />
          <rect
            x={1.5}
            y={1.5}
            width={width - 3}
            height={height - 3}
            rx={10}
            strokeWidth={3}
          />
        </g>
      </g>
      <path d={paper} transform="translate(1.5 2)" fill={SHADOW} />
      <path d={paper} fill={parchment.sheet} />
      <path
        d={`M${left} ${top + height * 0.34}L${left + width * 0.22} ${top}H${left + width * 0.36}L${left} ${top + height * 0.5}ZM${right} ${top + height * 0.3}L${left + width * 0.62} ${bottom}H${left + width * 0.72}L${right} ${top + height * 0.42}Z`}
        fill={parchment.crinkle}
        opacity={0.6}
      />
      <path
        d={`M${right} ${bottom - PAPER_CURL_PX}Q${right - PAPER_CURL_PX * 0.8} ${bottom - PAPER_CURL_PX * 1.1} ${right - PAPER_CURL_PX} ${bottom}Z`}
        fill={parchment.curl}
      />
      {crumbs.map(([cx, cy, r]) => (
        <circle
          key={`${cx},${cy}`}
          cx={cx * width}
          cy={cy * height}
          r={r}
          fill={parchment.crumb}
        />
      ))}
    </svg>
  );
}

/** 菓子を仕上げる、大理石の作業台。 */
function MarbleBench() {
  return (
    <svg
      aria-hidden="true"
      className="block size-full"
      viewBox="0 0 400 800"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width={400} height={800} fill={marble.base} />
      <g fill="none" stroke={marble.cloud}>
        <path
          d="M-30 330C60 290 90 240 190 205S330 130 430 60"
          strokeWidth={56}
        />
        <path
          d="M-30 800C70 740 120 700 220 660S350 590 430 520"
          strokeWidth={70}
        />
      </g>
      <g fill="none" stroke={marble.vein} strokeLinecap="round">
        <path
          d="M-30 322C40 288 66 246 130 232S236 160 290 142S370 88 430 52M130 232C176 262 210 262 250 306"
          strokeWidth={1.6}
        />
        <path
          d="M-30 792C40 752 80 700 150 690S250 626 306 612S380 548 430 510M150 690C120 668 60 660 20 620"
          strokeWidth={1.6}
        />
      </g>
    </svg>
  );
}

const CLOSE_MS = 300;
const SEAT_MS = 180;
const SEAL_SCALLOP_COUNT = 20;
const sealPath = createPleatedCirclePath(SEAL_SCALLOP_COUNT, 1, 0.93);
/** 封のシールに押した、サブレの形。 */
const sealSablePath = createSablePath(
  [
    { row: 0, column: 0 },
    { row: 1, column: 0 },
    { row: 1, column: 1 },
  ],
  0.03,
  0.22,
);

function WrappedTin({ frame, x, y, cellPx, rim, closing }: WorldCoverProps) {
  const wrapRef = useRef<SVGGElement>(null);
  const leftRef = useRef<SVGGElement>(null);
  const rightRef = useRef<SVGGElement>(null);
  const bandRef = useRef<SVGGElement>(null);
  const sealRef = useRef<SVGGElement>(null);
  const { rowCount, columnCount } = frame;
  const rimCells = rim / cellPx;
  const width = columnCount + rimCells * 2;
  const height = rowCount + rimCells * 2;
  const paperRim = rimCells - TIN_BODY_CELLS - TIN_GOLD_CELLS;
  const left = -paperRim;
  const right = columnCount + paperRim;
  const top = -paperRim;
  const bottom = rowCount + paperRim;
  const corner = TIN_CORNER_CELLS - TIN_BODY_CELLS - TIN_GOLD_CELLS;
  const middle = { x: columnCount / 2, y: rowCount / 2 };
  const bandHalf = Math.min(0.46, rowCount * 0.075);
  const sealRadius = Math.min(1.05, Math.min(columnCount, rowCount) * 0.17);

  useLayoutEffect(() => {
    if (
      !closing ||
      typeof wrapRef.current?.animate !== "function" ||
      prefersReducedMotion()
    ) {
      return;
    }
    const unfold: Keyframe[] = [
      { transform: "scaleX(0)", opacity: 0.4 },
      { transform: "scaleX(1)", opacity: 1 },
    ];
    const play = (
      element: SVGGElement | null,
      keyframes: Keyframe[],
      delay: number,
      end: number,
    ) =>
      element?.animate(keyframes, {
        duration: end - delay,
        delay,
        easing: MOTION_EASING.enter,
        fill: "backwards",
      });
    const animations = [
      play(leftRef.current, unfold, 0, 170),
      play(rightRef.current, unfold, 50, 210),
      play(
        bandRef.current,
        [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
        140,
        260,
      ),
      play(
        sealRef.current,
        [
          { transform: "scale(1.5)", opacity: 0 },
          { transform: "scale(1)", opacity: 1 },
        ],
        200,
        CLOSE_MS,
      ),
      play(
        wrapRef.current,
        [
          { transform: "scale(1)" },
          { transform: "scale(0.985)", offset: 0.4 },
          { transform: "scale(1)" },
        ],
        CLOSE_MS,
        CLOSE_MS + SEAT_MS,
      ),
    ];
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  }, [closing]);

  const leftEdge = { top: middle.x + 0.75, bottom: middle.x + 0.25 };
  const rightEdge = { top: middle.x - 0.25, bottom: middle.x - 0.75 };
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
      viewBox={`${-rimCells} ${-rimCells} ${width} ${height}`}
    >
      <g ref={wrapRef} className="origin-center [transform-box:fill-box]">
        <g ref={leftRef} className="origin-left [transform-box:fill-box]">
          <path
            d={`M${left + corner} ${top}H${leftEdge.top}L${leftEdge.bottom} ${bottom}H${left + corner}Q${left} ${bottom} ${left} ${bottom - corner}V${top + corner}Q${left} ${top} ${left + corner} ${top}Z`}
            fill={wrap.tissue}
          />
          <path
            d={`M${left + corner} ${top}H${middle.x * 0.62}L${left} ${rowCount * 0.36}V${top + corner}ZM${left + corner} ${bottom}L${left} ${bottom - corner}V${rowCount * 0.74}L${middle.x * 0.8} ${bottom}Z`}
            fill={wrap.tissueFacet}
          />
          <path
            d={`M${leftEdge.top} ${top}L${leftEdge.bottom} ${bottom}`}
            stroke={wrap.tissueEdge}
            strokeWidth={0.05}
          />
        </g>
        <g ref={rightRef} className="origin-right [transform-box:fill-box]">
          <path
            d={`M${right - corner} ${top}H${rightEdge.top}L${rightEdge.bottom} ${bottom}H${right - corner}Q${right} ${bottom} ${right} ${bottom - corner}V${top + corner}Q${right} ${top} ${right - corner} ${top}Z`}
            fill={wrap.tissue}
          />
          <path
            d={`M${right - corner} ${top}L${right} ${top + corner}V${rowCount * 0.28}L${middle.x * 1.2} ${top}ZM${right - corner} ${bottom}H${middle.x * 1.4}L${right} ${rowCount * 0.6}V${bottom - corner}Z`}
            fill={wrap.tissueFacet}
          />
          <path
            d={`M${rightEdge.top} ${top}L${rightEdge.bottom} ${bottom}`}
            stroke={wrap.tissueEdge}
            strokeWidth={0.05}
          />
        </g>
        <g ref={bandRef} className="origin-center [transform-box:fill-box]">
          <rect
            x={-rimCells}
            y={middle.y - bandHalf + 0.08}
            width={width}
            height={bandHalf * 2}
            fill={SHADOW}
          />
          <rect
            x={-rimCells}
            y={middle.y - bandHalf}
            width={width}
            height={bandHalf * 2}
            fill={wrap.band}
          />
          <path
            d={`M${-rimCells} ${middle.y - bandHalf + 0.12}h${width}M${-rimCells} ${middle.y + bandHalf - 0.12}h${width}`}
            stroke={wrap.bandGold}
            strokeWidth={0.05}
          />
        </g>
        <g transform={`translate(${middle.x} ${middle.y})`}>
          <g ref={sealRef} className="origin-center [transform-box:fill-box]">
            <g transform={`scale(${sealRadius})`}>
              <path
                d={sealPath}
                transform="translate(0.05 0.08)"
                fill={SHADOW}
              />
              <path d={sealPath} fill={wrap.seal} />
              <circle
                r={0.8}
                fill="none"
                stroke={wrap.sealDark}
                strokeWidth={0.04}
              />
              <g transform="scale(0.46) translate(-1 -1)">
                <path
                  d={sealSablePath}
                  transform="translate(-0.05 -0.06)"
                  fill={wrap.sealLight}
                />
                <path d={sealSablePath} fill={wrap.sealDark} />
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

export const world: PrototypeWorld = {
  Ground: memo(MarbleBench),
  Frame: memo(LinedTin),
  Tray: memo(CoolingRack),
  Piece: memo(SablePiece),
  Cover: memo(WrappedTin),
};
