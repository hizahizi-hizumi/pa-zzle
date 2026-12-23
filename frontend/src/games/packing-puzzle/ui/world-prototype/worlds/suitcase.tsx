import { memo, type ReactNode, useId, useLayoutEffect, useRef } from "react";

import {
  isPackingPuzzleOpenCell,
  listPackingPuzzleOpenCells,
} from "@/games/packing-puzzle/puzzle/board";
import type { PackingPuzzleCell } from "@/games/packing-puzzle/puzzle/shape";
import { createStraightOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";
import type {
  PrototypeWorld,
  WorldCoverProps,
  WorldFrameProps,
  WorldPieceProps,
  WorldTrayProps,
} from "@/games/packing-puzzle/ui/world-prototype/world";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

const colors = {
  sheet: "#d3daea",
  sheetLight: "#e6eaf4",
  sheetFold: "#b9c3db",
  lamp: "#fff3d6",
  throw: "#f0e7d6",
  throwEdge: "#d9c9ab",
  throwBand: "#cdb491",
  leather: "#a8652f",
  leatherLight: "#c98548",
  leatherShine: "#d99a5c",
  leatherDark: "#6f3d1a",
  leatherEdge: "#4d2910",
  thread: "#f0cf98",
  brass: "#e0b554",
  brassLight: "#fbe7a6",
  brassDark: "#8d6521",
  lining: "#f4ead4",
  liningStitch: "#cdb990",
  liningShade: "#7a5a2c",
  pocket: "#a99a86",
  pocketEdge: "#7f715f",
  pocketStitch: "#d2c6b3",
  metal: "#dfe2e2",
  metalShade: "#8f9696",
  ink: "#3c3a40",
  paper: "#f5efe2",
  shadow: "#1e1a2e",
  focus: "#1d4ed8",
} as const;

const SHADOW_OPACITY = 0.3;

type Point = readonly [x: number, y: number];

/** `createStraightOutlinePath` の線の角を丸める。半径は出っ張る角と引っ込む角で分ける。 */
function createSoftOutlinePath(
  cells: readonly PackingPuzzleCell[],
  inset: number,
  outerRadius: number,
  innerRadius: number,
): string {
  return createStraightOutlinePath(cells, inset)
    .split("Z")
    .filter(Boolean)
    .map((loop) => {
      const points = loop
        .slice(1)
        .split("L")
        .map((point) => point.split(" ").map(Number) as unknown as Point);
      const corners = points.map(([x, y], index) => {
        const [previousX, previousY] = points.at(index - 1)!;
        const [nextX, nextY] = points[(index + 1) % points.length]!;
        const incoming = [
          Math.sign(x - previousX),
          Math.sign(y - previousY),
        ] as const;
        const outgoing = [Math.sign(nextX - x), Math.sign(nextY - y)] as const;
        const turnsOutward =
          incoming[0] * outgoing[1] - incoming[1] * outgoing[0] > 0;
        const radius = turnsOutward ? outerRadius : innerRadius;
        return `${x - incoming[0] * radius} ${y - incoming[1] * radius}Q${x} ${y} ${x + outgoing[0] * radius} ${y + outgoing[1] * radius}`;
      });
      return `M${corners.join("L")}Z`;
    })
    .join("");
}

/* ---------- 荷物（たたんだ布） ---------- */

type Fabric = {
  base: string;
  /** 縁の縫い糸。 */
  thread: string;
  /** 外周の線。隣との境目になる。 */
  edge: string;
  /** 柄の1枚の大きさ（1マスを割り切る長さ）。無地なら持たない。 */
  tile?: number;
  print?: ReactNode;
};

/** 手元の並びの順。1問で使う最初の10個は、色と柄の両方を変えてある。 */
const fabrics: readonly Fabric[] = [
  {
    // 赤いタータン
    base: "#c8453c",
    thread: "#f7d9b0",
    edge: "#74201d",
    tile: 0.5,
    print: (
      <>
        <path
          d="M0 .13H.5M.13 0V.5"
          stroke="#7d2230"
          strokeWidth=".14"
          opacity=".62"
        />
        <path d="M0 .36H.5M.36 0V.5" stroke="#f6d58c" strokeWidth=".028" />
      </>
    ),
  },
  {
    // 紺の水玉
    base: "#33477f",
    thread: "#c9d6f5",
    edge: "#18244a",
    tile: 0.5,
    print: (
      <>
        <circle cx=".125" cy=".125" r=".062" fill="#f7f3e6" />
        <circle cx=".375" cy=".375" r=".062" fill="#f7f3e6" />
      </>
    ),
  },
  {
    // からし色の編み目
    base: "#e2a92f",
    thread: "#fff0bd",
    edge: "#8a5c0c",
    tile: 0.25,
    print: (
      <path
        d="M.02 .02L.125 .13L.23 .02M.02 .145L.125 .255L.23 .145"
        fill="none"
        stroke="#a9700f"
        strokeWidth=".04"
        strokeLinecap="round"
      />
    ),
  },
  {
    // 生成りに青の横縞
    base: "#f8f3e6",
    thread: "#8a93a8",
    edge: "#6c7285",
    tile: 0.25,
    print: <path d="M0 .125H.25" stroke="#4a78b0" strokeWidth=".09" />,
  },
  {
    // 緑のギンガム
    base: "#eef4e4",
    thread: "#2f6b3f",
    edge: "#2b5a37",
    tile: 0.25,
    print: (
      <>
        <rect width=".125" height=".25" fill="#4d9a5b" opacity=".55" />
        <rect width=".25" height=".125" fill="#4d9a5b" opacity=".55" />
      </>
    ),
  },
  {
    // 紫のひし形
    base: "#8a5fae",
    thread: "#ecd9fa",
    edge: "#472a63",
    tile: 0.5,
    print: (
      <>
        <path d="M.25 0L.5 .25L.25 .5L0 .25Z" fill="#b992d6" />
        <path d="M0 0L.5 .5M.5 0L0 .5" stroke="#f3e6fb" strokeWidth=".02" />
      </>
    ),
  },
  {
    // 青緑の無地に近いタオル地
    base: "#3fa39c",
    thread: "#e4fbf4",
    edge: "#17605c",
    tile: 0.125,
    print: <circle cx=".0625" cy=".0625" r=".022" fill="#2b857f" />,
  },
  {
    // 桃色の太い縞
    base: "#f3a3ad",
    thread: "#a53a56",
    edge: "#9c3d55",
    tile: 0.5,
    print: <path d="M.125 0V.5M.375 0V.5" stroke="#fdeef0" strokeWidth=".1" />,
  },
  {
    // 灰のヘリンボーン
    base: "#8b9099",
    thread: "#f1f1ee",
    edge: "#42464f",
    tile: 0.25,
    print: (
      <path
        d="M0 .1L.125 0L.25 .1M0 .225L.125 .125L.25 .225"
        fill="none"
        stroke="#d5d8dc"
        strokeWidth=".035"
      />
    ),
  },
  {
    // だいだいの無地
    base: "#ea7b3c",
    thread: "#ffe2bd",
    edge: "#8e3c12",
  },
  {
    // こげ茶に星の刺し子
    base: "#6b4a3c",
    thread: "#f0d9b8",
    edge: "#33201a",
    tile: 0.5,
    print: (
      <path
        d="M.25 .15V.35M.15 .25H.35"
        stroke="#f0d9b8"
        strokeWidth=".035"
        strokeLinecap="round"
      />
    ),
  },
  {
    // 若草の細縞
    base: "#b9cf52",
    thread: "#4f6414",
    edge: "#566a18",
    tile: 0.25,
    print: <path d="M0 .25L.25 0" stroke="#f4f8d2" strokeWidth=".045" />,
  },
];

const PIECE_LOOSE = { inset: 0.045, outer: 0.24, inner: 0.13 } as const;
/** 押されて四隅まで広がり、隣と触れる。 */
const PIECE_PRESSED = { inset: 0.018, outer: 0.15, inner: 0.07 } as const;
const HEM_INSET = 0.135;

const pressKeyframes: Keyframe[] = [
  { transform: "scale(1.05)" },
  { transform: "scale(0.965)", offset: 0.45 },
  { transform: "none" },
];
const settleKeyframes: Keyframe[] = [
  { transform: "none" },
  { transform: "scale(0.955)", offset: 0.4 },
  { transform: "none" },
];

function has(cells: readonly PackingPuzzleCell[], row: number, column: number) {
  return cells.some((cell) => cell.row === row && cell.column === column);
}

/** マスの境を横切る折り目。両端の縁では、つまんだように少し深くする。 */
function createFoldPaths(cells: readonly PackingPuzzleCell[]) {
  const folds: string[] = [];
  const pinches: string[] = [];
  for (const { row, column } of cells) {
    if (has(cells, row, column + 1)) {
      const x = column + 1;
      folds.push(`M${x} ${row + 0.04}q.035 .46 0 .92`);
      if (!has(cells, row - 1, column) || !has(cells, row - 1, column + 1)) {
        pinches.push(`M${x} ${row + 0.03}v.17`);
      }
      if (!has(cells, row + 1, column) || !has(cells, row + 1, column + 1)) {
        pinches.push(`M${x} ${row + 0.97}v-.17`);
      }
    }
    if (has(cells, row + 1, column)) {
      const y = row + 1;
      folds.push(`M${column + 0.04} ${y}q.46 .035 .92 0`);
      if (!has(cells, row, column - 1) || !has(cells, row + 1, column - 1)) {
        pinches.push(`M${column + 0.03} ${y}h.17`);
      }
      if (!has(cells, row, column + 1) || !has(cells, row + 1, column + 1)) {
        pinches.push(`M${column + 0.97} ${y}h-.17`);
      }
    }
  }
  return { folds: folds.join(""), pinches: pinches.join("") };
}

/** 引っ込む角から布の内側へ寄る、斜めのしわ。 */
function createPuckerPath(cells: readonly PackingPuzzleCell[]) {
  return cells
    .flatMap(({ row, column }) =>
      ([-1, 1] as const).flatMap((down) =>
        ([-1, 1] as const).map((right) =>
          has(cells, row + down, column) &&
          has(cells, row, column + right) &&
          !has(cells, row + down, column + right)
            ? `M${column + 0.5 + right * 0.48} ${row + 0.5 + down * 0.48}q${-right * 0.1} ${-down * 0.04} ${-right * 0.17} ${-down * 0.17}`
            : "",
        ),
      ),
    )
    .join("");
}

/** マスの中心を結ぶ線。太い線で重ねて、布のいちばん高い所の明るさにする。 */
function createSpinePath(cells: readonly PackingPuzzleCell[]) {
  return cells
    .flatMap(({ row, column }) => [
      `M${column + 0.5} ${row + 0.5}h0`,
      has(cells, row, column + 1) ? `M${column + 0.5} ${row + 0.5}h1` : "",
      has(cells, row + 1, column) ? `M${column + 0.5} ${row + 0.5}v1` : "",
      // 4マスの真ん中は、どの線も通らず暗く残るので埋める。
      has(cells, row, column + 1) &&
      has(cells, row + 1, column) &&
      has(cells, row + 1, column + 1)
        ? `M${column + 0.5} ${row + 0.5}h1v1h-1Z`
        : "",
    ])
    .join("");
}

function Piece({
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
  const wasClearedRef = useRef(cleared);
  const { cells, rowCount, columnCount } = shape;
  const fabric = fabrics[variant % fabrics.length]!;
  const edge = placed ? PIECE_PRESSED : PIECE_LOOSE;
  const outline = createSoftOutlinePath(
    cells,
    edge.inset,
    edge.outer,
    edge.inner,
  );
  const hem = createSoftOutlinePath(cells, HEM_INSET, 0.14, 0.06);
  const { folds, pinches } = createFoldPaths(cells);
  const spine = createSpinePath(cells);
  const shadowOffset = placed
    ? "none"
    : lifted
      ? "translate(.13px, .2px)"
      : "translate(.045px, .065px)";

  useLayoutEffect(() => {
    const body = bodyRef.current;
    const pressed = placed && !wasPlacedRef.current;
    const settled = cleared && !wasClearedRef.current;
    wasPlacedRef.current = placed;
    wasClearedRef.current = cleared;
    if (typeof body?.animate !== "function" || prefersReducedMotion()) {
      return;
    }
    if (pressed) {
      body.animate(pressKeyframes, {
        duration: 240,
        easing: MOTION_EASING.standard,
      });
    }
    // 最後の1つが収まってから、全部がいっしょに押し込まれる。
    if (settled) {
      body.animate(settleKeyframes, {
        duration: 300,
        delay: 260,
        easing: MOTION_EASING.standard,
      });
    }
  }, [placed, cleared]);

  return (
    <svg
      aria-hidden="true"
      className="block overflow-visible"
      width={columnCount * cellPx}
      height={rowCount * cellPx}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <defs>
        {fabric.tile !== undefined && (
          <pattern
            id={`${id}print`}
            width={fabric.tile}
            height={fabric.tile}
            patternUnits="userSpaceOnUse"
            patternTransform={`rotate(${(rotation % 4) * 90})`}
          >
            {fabric.print}
          </pattern>
        )}
        <clipPath id={`${id}clip`}>
          <path d={outline} />
        </clipPath>
      </defs>
      <path
        d={outline}
        className="pointer-events-none transition-[transform,opacity] duration-150 motion-reduce:transition-none"
        style={{ transform: shadowOffset }}
        fill={colors.shadow}
        opacity={placed ? 0 : lifted ? 0.24 : SHADOW_OPACITY}
      />
      <path
        d={outline}
        className="pointer-events-none hidden group-focus-visible/cookie:inline"
        fill="none"
        stroke={colors.focus}
        strokeWidth={0.2}
        strokeLinejoin="round"
      />
      <g ref={bodyRef} className="[transform-box:fill-box] origin-center">
        <path
          d={outline}
          fill={fabric.base}
          className={pressableByShape ? "pointer-events-auto" : undefined}
        />
        <g className="pointer-events-none" clipPath={`url(#${id}clip)`}>
          {fabric.tile !== undefined && (
            <path d={outline} fill={`url(#${id}print)`} />
          )}
          {/* 真ん中の高い所。押されると低くなり、明るさが薄れる。 */}
          <g
            fill="#fff"
            stroke="#fff"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="translate(-.05 -.06)"
          >
            <path d={spine} strokeWidth=".62" opacity={placed ? 0.04 : 0.08} />
            <path d={spine} strokeWidth=".42" opacity={placed ? 0.05 : 0.1} />
            <path d={spine} strokeWidth=".2" opacity={placed ? 0.04 : 0.12} />
          </g>
          {/* 折り目は、くぼみの影と、その右下の縁の明るい線で見せる。 */}
          <g fill="none" strokeLinecap="round" stroke={fabric.edge}>
            <path d={folds} strokeWidth=".045" opacity={placed ? 0.24 : 0.36} />
            <path
              d={folds}
              transform="translate(.04 .04)"
              stroke="#fff"
              strokeWidth=".03"
              opacity=".16"
            />
            <path d={createPuckerPath(cells)} strokeWidth=".05" opacity=".55" />
            <path d={pinches} strokeWidth=".055" opacity=".7" />
          </g>
          <path
            d={hem}
            fill="none"
            stroke={fabric.thread}
            strokeWidth=".032"
            strokeDasharray=".085 .055"
          />
          {/* 縁へ向かう丸み。押されると幅が狭くなり、平らに見える。 */}
          <g fill="none" stroke={fabric.edge}>
            <path
              d={outline}
              transform="translate(-.03 -.04)"
              strokeWidth={placed ? 0.2 : 0.42}
              opacity=".18"
            />
            <path
              d={outline}
              transform="translate(-.02 -.03)"
              strokeWidth={placed ? 0.11 : 0.25}
              opacity=".28"
            />
          </g>
          <path
            d={outline}
            transform="translate(.05 .06)"
            fill="none"
            stroke="#fff"
            strokeWidth={placed ? 0.05 : 0.09}
            opacity={placed ? 0.3 : 0.5}
          />
        </g>
        <path
          d={outline}
          className="pointer-events-none"
          fill="none"
          stroke={fabric.edge}
          strokeWidth=".035"
        />
      </g>
    </svg>
  );
}

/* ---------- 先に入れた小物（1マスの中心が原点） ---------- */

function Camera() {
  return (
    <>
      <path d="M-.14-.24h.28l.05 .1h-.38Z" fill={colors.metalShade} />
      <rect
        x="-.35"
        y="-.16"
        width=".7"
        height=".42"
        rx=".06"
        fill={colors.metal}
      />
      <rect x="-.35" y="-.06" width=".7" height=".24" fill={colors.ink} />
      <circle cy=".06" r=".165" fill={colors.metal} />
      <circle cy=".06" r=".125" fill={colors.ink} />
      <circle cy=".06" r=".065" fill="#6d86a8" />
      <circle cx="-.03" cy=".03" r=".025" fill="#fff" />
      <rect x=".19" y="-.13" width=".1" height=".045" fill={colors.brass} />
    </>
  );
}

function AlarmClock() {
  return (
    <>
      <path
        d="M-.2 .24l-.07 .1M.2 .24l.07 .1"
        stroke={colors.ink}
        strokeWidth=".07"
        strokeLinecap="round"
      />
      <circle cx="-.18" cy="-.25" r=".115" fill={colors.brass} />
      <circle cx=".18" cy="-.25" r=".115" fill={colors.brass} />
      <circle cy=".03" r=".3" fill={colors.brassDark} />
      <circle cy=".03" r=".235" fill={colors.paper} />
      <path
        d="M0-.12V.03L.11 .1"
        fill="none"
        stroke={colors.ink}
        strokeWidth=".045"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

const shoeSole =
  "M-.19-.35C-.08-.36-.04-.24-.05-.1C-.06 0-.07 .06-.07 .16C-.07 .3-.1 .35-.18 .35C-.27 .35-.3 .29-.3 .16C-.3 .06-.33 0-.34-.1C-.35-.25-.3-.35-.19-.35Z";

function Shoes() {
  const shoe = (
    <>
      <path d={shoeSole} fill={colors.leatherEdge} />
      <path
        d="M-.185 .3C-.25 .3-.26 .25-.26 .16V.06C-.26 0-.11 0-.11 .06V.16C-.11 .25-.12 .3-.185 .3Z"
        fill={colors.paper}
      />
      <path
        d="M-.25-.03h.12M-.26-.1h.13"
        stroke={colors.paper}
        strokeWidth=".03"
        strokeLinecap="round"
      />
    </>
  );
  return (
    <>
      {shoe}
      <g transform="scale(-1 1)">{shoe}</g>
    </>
  );
}

function Book() {
  return (
    <>
      <rect
        x="-.25"
        y="-.31"
        width=".54"
        height=".66"
        rx=".03"
        fill={colors.paper}
      />
      <rect
        x="-.28"
        y="-.34"
        width=".54"
        height=".66"
        rx=".04"
        fill="#59707a"
      />
      <rect x="-.28" y="-.34" width=".1" height=".66" rx=".04" fill="#3e525b" />
      <rect
        x="-.09"
        y="-.22"
        width=".26"
        height=".15"
        rx=".02"
        fill={colors.paper}
      />
      <path d="M.1 .32V.08l.05 .04l.05-.04V.32Z" fill={colors.brass} />
    </>
  );
}

function WashBag() {
  return (
    <>
      <path
        d="M-.13-.18V-.3Q-.13-.35-.08-.35H.08Q.13-.35 .13-.3V-.18"
        fill="none"
        stroke={colors.ink}
        strokeWidth=".05"
      />
      <rect x="-.35" y="-.2" width=".7" height=".5" rx=".13" fill="#d9dfd6" />
      <path
        d="M-.35 .06H.35V.17Q.35 .3 .22 .3H-.22Q-.35 .3-.35 .17Z"
        fill="#aab6ac"
      />
      <path
        d="M-.29-.07H.29"
        stroke={colors.ink}
        strokeWidth=".04"
        strokeDasharray=".04 .025"
      />
      <rect
        x=".12"
        y="-.1"
        width=".1"
        height=".12"
        rx=".03"
        fill={colors.brass}
      />
    </>
  );
}

/** 上の行の左から順に使う。どの盤面でも、始めの数個は同じ組になる。 */
const belongings = [
  {
    Art: Shoes,
    shadow: `${shoeSole}M.19-.35C.08-.36 .04-.24 .05-.1C.06 0 .07 .06 .07 .16C.07 .3 .1 .35 .18 .35C.27 .35 .3 .29 .3 .16C.3 .06 .33 0 .34-.1C.35-.25 .3-.35 .19-.35Z`,
  },
  { Art: Camera, shadow: "M-.35-.13H-.18L-.14-.24H.14L.18-.13H.35V.26H-.35Z" },
  {
    Art: AlarmClock,
    shadow:
      "M-.3 .03A.3 .3 0 0 0 .3 .03A.3 .3 0 0 0-.3 .03M.07-.25A.11 .11 0 0 0 .29-.25A.11 .11 0 0 0 .07-.25",
  },
  { Art: Book, shadow: "M-.25-.31H.29V.35H-.25Z" },
  { Art: WashBag, shadow: "M-.35-.14Q-.3-.2-.2-.2H.35V.24Q.32 .3 .2 .3H-.35Z" },
] as const;

/* ---------- かばん ---------- */

const CORNER_RADIUS = 0.36;

function LeatherShell({ width, height }: { width: number; height: number }) {
  return (
    <>
      <rect
        x=".09"
        y=".13"
        width={width}
        height={height}
        rx={CORNER_RADIUS}
        fill={colors.shadow}
        opacity={SHADOW_OPACITY}
      />
      <rect
        width={width}
        height={height}
        rx={CORNER_RADIUS}
        fill={colors.leatherEdge}
      />
      <rect
        x=".025"
        y=".025"
        width={width - 0.06}
        height={height - 0.06}
        rx={CORNER_RADIUS - 0.03}
        fill={colors.leatherLight}
      />
      <rect
        x=".055"
        y=".055"
        width={width - 0.09}
        height={height - 0.09}
        rx={CORNER_RADIUS - 0.05}
        fill={colors.leather}
      />
    </>
  );
}

/** 四隅に同じ物を、かどの向きに合わせて描く。 */
function AtCorners({
  width,
  height,
  children,
}: {
  width: number;
  height: number;
  children: ReactNode;
}) {
  return (
    <>
      <g>{children}</g>
      <g transform={`translate(${width} 0) scale(-1 1)`}>{children}</g>
      <g transform={`translate(0 ${height}) scale(1 -1)`}>{children}</g>
      <g transform={`translate(${width} ${height}) scale(-1 -1)`}>{children}</g>
    </>
  );
}

const LATCH_POSITIONS = [0.22, 0.78] as const;

function Frame({ frame, x, y, cellPx, rim }: WorldFrameProps) {
  const id = useId();
  const { rowCount, columnCount, openCells } = frame;
  const rimCells = rim / cellPx;
  const width = columnCount + rimCells * 2;
  const height = rowCount + rimCells * 2;
  const filledCells = openCells.flatMap((open, index) =>
    open
      ? []
      : [{ row: Math.floor(index / columnCount), column: index % columnCount }],
  );
  const quilting = listPackingPuzzleOpenCells(frame)
    .flatMap(({ row, column }) => [
      isPackingPuzzleOpenCell(frame, { row, column: column + 1 })
        ? `M${column + 1} ${row}v1`
        : "",
      isPackingPuzzleOpenCell(frame, { row: row + 1, column })
        ? `M${column} ${row + 1}h1`
        : "",
    ])
    .join("");
  const pocket = createSoftOutlinePath(filledCells, 0.02, 0.12, 0.08);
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
      viewBox={`0 0 ${width} ${height}`}
    >
      <defs>
        <linearGradient id={`${id}left`}>
          <stop offset="0" stopColor={colors.liningShade} stopOpacity=".5" />
          <stop offset="1" stopColor={colors.liningShade} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}top`} x2="0" y2="1">
          <stop offset="0" stopColor={colors.liningShade} stopOpacity=".5" />
          <stop offset="1" stopColor={colors.liningShade} stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}lining`}>
          <rect width={columnCount} height={rowCount} />
        </clipPath>
      </defs>
      <LeatherShell width={width} height={height} />
      <rect
        x=".13"
        y=".13"
        width={width - 0.26}
        height={height - 0.26}
        rx={CORNER_RADIUS - 0.13}
        fill="none"
        stroke={colors.thread}
        strokeWidth=".03"
        strokeDasharray=".1 .07"
      />
      <AtCorners width={width} height={height}>
        <path
          d={`M.02 .72V${CORNER_RADIUS}Q.02 .02 ${CORNER_RADIUS} .02H.72Q.7 .16 .58 ${rimCells}H${rimCells}V.58Q.16 .7 .02 .72Z`}
          fill={colors.leatherDark}
          stroke={colors.leatherEdge}
          strokeWidth=".025"
        />
        <circle cx=".52" cy=".13" r=".045" fill={colors.brass} />
        <circle cx=".13" cy=".52" r=".045" fill={colors.brass} />
      </AtCorners>
      {/* 上の縁に蓋のちょうつがい、下の縁に留め金の受け。 */}
      {LATCH_POSITIONS.map((ratio) => (
        <g key={ratio} transform={`translate(${width * ratio} 0)`}>
          <rect
            x="-.32"
            y=".04"
            width=".64"
            height=".17"
            rx=".04"
            fill={colors.brassDark}
          />
          <rect
            x="-.31"
            y=".045"
            width=".62"
            height=".12"
            rx=".04"
            fill={colors.brass}
          />
          <path
            d="M-.12 .04v.17M.12 .04v.17"
            stroke={colors.brassDark}
            strokeWidth=".03"
          />
          <g transform={`translate(0 ${height})`}>
            <rect
              x="-.26"
              y="-.23"
              width=".52"
              height=".21"
              rx=".05"
              fill={colors.brassDark}
            />
            <rect
              x="-.25"
              y="-.225"
              width=".5"
              height=".165"
              rx=".05"
              fill={colors.brass}
            />
            <rect
              x="-.09"
              y="-.18"
              width=".18"
              height=".08"
              rx=".03"
              fill={colors.leatherEdge}
            />
          </g>
        </g>
      ))}
      {/* 外側へ倒した取っ手の、縁に掛かって見える所。 */}
      <g transform={`translate(${width / 2} ${height - 0.11})`}>
        <path d="M-.6 0H.6" stroke={colors.leatherEdge} strokeWidth=".17" />
        <path d="M-.6-.01H.6" stroke={colors.leatherDark} strokeWidth=".12" />
        <path
          d="M-.74 0h.14M.6 0h.14"
          stroke={colors.brass}
          strokeWidth=".17"
        />
      </g>
      <g transform={`translate(${rimCells} ${rimCells})`}>
        <rect width={columnCount} height={rowCount} fill={colors.lining} />
        <g clipPath={`url(#${id}lining)`}>
          <path
            d={quilting}
            transform="translate(.025 .025)"
            stroke="#fff"
            strokeWidth=".035"
            opacity=".6"
          />
          <path
            d={quilting}
            stroke={colors.liningStitch}
            strokeWidth=".035"
            strokeDasharray=".1 .1"
            strokeDashoffset="-.05"
          />
          {filledCells.length > 0 && (
            <>
              <path
                d={pocket}
                fillRule="evenodd"
                fill={colors.pocket}
                stroke={colors.pocketEdge}
                strokeWidth=".04"
              />
              <path
                d={createSoftOutlinePath(filledCells, 0.075, 0.09, 0.05)}
                fill="none"
                stroke={colors.pocketStitch}
                strokeWidth=".022"
                strokeDasharray=".07 .05"
              />
            </>
          )}
          {/* 左と上の壁が底に落とす影。 */}
          <rect width=".34" height={rowCount} fill={`url(#${id}left)`} />
          <rect width={columnCount} height=".34" fill={`url(#${id}top)`} />
        </g>
        {filledCells.map(({ row, column }, index) => {
          const Belonging = belongings[index % belongings.length]!;
          return (
            <g
              key={`${row},${column}`}
              transform={`translate(${column + 0.5} ${row + 0.5})`}
            >
              <path
                d={Belonging.shadow}
                transform="translate(.05 .065)"
                fill={colors.shadow}
                opacity=".32"
              />
              <Belonging.Art />
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/* ---------- 蓋 ---------- */

const LID_FALL_MS = 230;
const LATCH_MS = 70;

function Cover({ frame, x, y, cellPx, rim, closing }: WorldCoverProps) {
  const id = useId();
  const lidRef = useRef<HTMLDivElement>(null);
  const width = frame.columnCount + (rim / cellPx) * 2;
  const height = frame.rowCount + (rim / cellPx) * 2;

  useLayoutEffect(() => {
    const lid = lidRef.current;
    if (
      !closing ||
      typeof lid?.animate !== "function" ||
      prefersReducedMotion()
    ) {
      return;
    }
    const animations = [
      // 上の縁のちょうつがいを軸に、手前へ倒れて閉まる。
      lid.animate(
        [
          { transform: "perspective(2200px) rotateX(82deg)" },
          { transform: "perspective(2200px) rotateX(0deg)" },
        ],
        { duration: LID_FALL_MS, easing: MOTION_EASING.exit },
      ),
      ...Array.from(lid.querySelectorAll("[data-latch]"), (latch) =>
        latch.animate(
          [
            { transform: "translateY(.2px) scaleY(.35)" },
            { transform: "translateY(-.05px) scaleY(1.12)", offset: 0.75 },
            { transform: "none" },
          ],
          { duration: LATCH_MS, delay: LID_FALL_MS, fill: "backwards" },
        ),
      ),
      ...Array.from(lid.querySelectorAll("[data-glint]"), (glint) =>
        glint.animate(
          [
            { transform: "scale(0)", opacity: 1 },
            { transform: "scale(1)", opacity: 1, offset: 0.4 },
            { transform: "scale(1.25)", opacity: 0 },
          ],
          {
            duration: 340,
            delay: LID_FALL_MS + LATCH_MS,
            easing: MOTION_EASING.celebrate,
          },
        ),
      ),
      ...Array.from(lid.querySelectorAll("[data-tag]"), (tag) =>
        tag.animate(
          [
            { transform: "rotate(26deg)" },
            { transform: "rotate(-14deg)", offset: 0.35 },
            { transform: "rotate(7deg)", offset: 0.65 },
            { transform: "none" },
          ],
          {
            duration: 620,
            delay: LID_FALL_MS,
            easing: MOTION_EASING.standard,
            fill: "backwards",
          },
        ),
      ),
    ];
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [closing]);

  return (
    <div
      ref={lidRef}
      className="absolute origin-top"
      style={{
        left: x - rim,
        top: y - rim,
        width: width * cellPx,
        height: height * cellPx,
      }}
    >
      <svg
        aria-hidden="true"
        className="block size-full overflow-visible"
        viewBox={`0 0 ${width} ${height}`}
      >
        <defs>
          <linearGradient id={`${id}top`} x2="1" y2="1">
            <stop offset="0" stopColor={colors.leatherShine} />
            <stop
              offset=".55"
              stopColor={colors.leatherLight}
              stopOpacity=".6"
            />
            <stop offset="1" stopColor={colors.leather} />
          </linearGradient>
        </defs>
        <LeatherShell width={width} height={height} />
        {/* 天面のふくらみ。 */}
        <rect
          x=".3"
          y=".3"
          width={width - 0.6}
          height={height - 0.6}
          rx=".3"
          fill={`url(#${id}top)`}
        />
        <rect
          x=".2"
          y=".2"
          width={width - 0.4}
          height={height - 0.4}
          rx=".26"
          fill="none"
          stroke={colors.thread}
          strokeWidth=".04"
          strokeDasharray=".13 .09"
        />
        {LATCH_POSITIONS.map((ratio) => (
          <g key={ratio} transform={`translate(${width * ratio} 0)`}>
            <rect
              x="-.2"
              y=".03"
              width=".48"
              height={height - 0.06}
              fill={colors.shadow}
              opacity=".2"
            />
            <rect
              x="-.24"
              y=".02"
              width=".48"
              height={height - 0.04}
              fill={colors.leatherDark}
            />
            <path
              d={`M-.17 .1V${height - 0.1}M.17 .1V${height - 0.1}`}
              stroke={colors.thread}
              strokeWidth=".028"
              strokeDasharray=".1 .08"
              opacity=".8"
            />
          </g>
        ))}
        <AtCorners width={width} height={height}>
          <path
            d={`M.02 1.15V${CORNER_RADIUS}Q.02 .02 ${CORNER_RADIUS} .02H1.15Q1.1 1.1 .02 1.15Z`}
            fill={colors.leatherDark}
            stroke={colors.leatherEdge}
            strokeWidth=".03"
          />
          <circle cx=".94" cy=".18" r=".06" fill={colors.brass} />
          <circle cx=".18" cy=".94" r=".06" fill={colors.brass} />
          <circle cx=".36" cy=".36" r=".06" fill={colors.brass} />
        </AtCorners>
        <TravelStickers width={width} height={height} />
        <LidHandle x={width / 2} y={height - 0.62} />
        {LATCH_POSITIONS.map((ratio) => (
          <g
            key={ratio}
            transform={`translate(${width * ratio} ${height - 0.5})`}
          >
            <rect
              x="-.31"
              y="-.27"
              width=".7"
              height=".76"
              rx=".08"
              fill={colors.shadow}
              opacity=".28"
            />
            <rect
              x="-.35"
              y="-.32"
              width=".7"
              height=".78"
              rx=".08"
              fill={colors.brassDark}
            />
            <rect
              x="-.32"
              y="-.3"
              width=".64"
              height=".7"
              rx=".07"
              fill={colors.brass}
            />
            <g data-latch="">
              <rect
                x="-.2"
                y="-.2"
                width=".4"
                height=".46"
                rx=".07"
                fill={colors.brassDark}
              />
              <rect
                x="-.18"
                y="-.19"
                width=".36"
                height=".4"
                rx=".06"
                fill={colors.brassLight}
              />
              <circle cy=".03" r=".06" fill={colors.leatherEdge} />
            </g>
            {closing && (
              <path
                data-glint=""
                d="M0-.7V-.46M.56-.5L.42-.34M-.56-.5L-.42-.34M.74 .02H.5M-.74 .02H-.5"
                className="opacity-0"
                stroke={colors.brassLight}
                strokeWidth=".09"
                strokeLinecap="round"
              />
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

/** 蓋の下の縁に寝かせた取っ手と、そこに結んだ荷札。 */
function LidHandle({ x, y }: { x: number; y: number }) {
  const grip = "M-.72 .3V.05Q-.72-.2-.47-.2H.47Q.72-.2 .72 .05V.3";
  return (
    <g transform={`translate(${x} ${y})`} fill="none" strokeLinecap="round">
      <path
        d={grip}
        transform="translate(.06 .09)"
        stroke={colors.shadow}
        strokeWidth=".24"
        opacity=".28"
      />
      <path d={grip} stroke={colors.leatherEdge} strokeWidth=".27" />
      <path d={grip} stroke={colors.leatherDark} strokeWidth=".21" />
      <path
        d={grip}
        stroke={colors.thread}
        strokeWidth=".028"
        strokeDasharray=".09 .08"
      />
      <rect
        x="-.86"
        y=".2"
        width=".28"
        height=".24"
        rx=".05"
        fill={colors.brass}
        stroke={colors.brassDark}
        strokeWidth=".03"
      />
      <rect
        x=".58"
        y=".2"
        width=".28"
        height=".24"
        rx=".05"
        fill={colors.brass}
        stroke={colors.brassDark}
        strokeWidth=".03"
      />
      <g transform="translate(.3 -.26)">
        <g data-tag="">
          <path
            d="M0 0Q-.06-.2 .02-.36"
            stroke={colors.paper}
            strokeWidth=".045"
          />
          <g transform="translate(.02 -.34) rotate(14)">
            <path
              d="M-.17-.12L0-.02L.17-.12V-.92H-.17Z"
              transform="translate(.05 .06)"
              fill={colors.shadow}
              opacity=".25"
            />
            <path
              d="M-.24-.14L-.1 0H.1L.24-.14V-.86Q.24-.92 .18-.92H-.18Q-.24-.92-.24-.86Z"
              fill={colors.paper}
              stroke={colors.throwEdge}
              strokeWidth=".025"
            />
            <circle cy="-.11" r=".055" fill={colors.brassDark} />
            <path
              d="M-.13-.36H.13M-.13-.52H.13M-.13-.68H.05"
              stroke={colors.sheetFold}
              strokeWidth=".05"
            />
          </g>
        </g>
      </g>
    </g>
  );
}

/** 旅先で貼った札。文字は入れず、山・飛行機・夕日の絵にする。 */
function TravelStickers({ width, height }: { width: number; height: number }) {
  const size = Math.min(width, height);
  const scale = size * 0.115;
  return (
    <>
      <g
        transform={`translate(${width * 0.47} ${height * 0.3}) rotate(-9) scale(${scale})`}
      >
        <circle r="1.04" cx=".05" cy=".07" fill={colors.shadow} opacity=".22" />
        <circle r="1.04" fill={colors.paper} />
        <circle r=".9" fill="#5f8fb4" />
        <path
          d="M-.84 .32L-.3-.4L.08 .1L.32-.2L.84 .32Q.55 .9 0 .9T-.84 .32Z"
          fill="#33566f"
        />
        <path
          d="M-.3-.4L-.52-.1L-.36-.16L-.26-.04L-.1-.14Z"
          fill={colors.paper}
        />
        <circle cx=".42" cy="-.46" r=".16" fill={colors.lamp} />
      </g>
      <g
        transform={`translate(${width * 0.58} ${height * 0.57}) rotate(8) scale(${scale})`}
      >
        <rect
          x="-1"
          y="-.63"
          width="2.1"
          height="1.4"
          rx=".14"
          fill={colors.shadow}
          opacity=".22"
        />
        <rect
          x="-1.05"
          y="-.7"
          width="2.1"
          height="1.4"
          rx=".14"
          fill={colors.paper}
        />
        <rect
          x="-.92"
          y="-.57"
          width="1.84"
          height="1.14"
          rx=".07"
          fill="#d9694f"
        />
        <path
          d="M-.62 .16L-.1 .02L-.36-.42H-.2L.22-.07L.56-.17Q.76-.2 .74-.08Q.72 .02 .58 .06L.24 .15L.06 .5H-.08L-.06 .22L-.5 .32L-.7 .2Z"
          fill={colors.paper}
        />
      </g>
    </>
  );
}

/* ---------- 手元と地 ---------- */

const FRINGE_STEP_PX = 9;
const FRINGE_LENGTH_PX = 6;

/** ベッドの上に広げた、房つきのひざ掛け。 */
function Tray({ x, y, width, height }: WorldTrayProps) {
  const id = useId();
  const count = Math.floor((width - 12) / FRINGE_STEP_PX);
  const start = (width - (count - 1) * FRINGE_STEP_PX) / 2;
  const fringe = Array.from(
    { length: count },
    (_, index) =>
      `M${start + index * FRINGE_STEP_PX} ${FRINGE_LENGTH_PX}v${-FRINGE_LENGTH_PX}M${start + index * FRINGE_STEP_PX} ${height - FRINGE_LENGTH_PX}v${FRINGE_LENGTH_PX}`,
  ).join("");
  const top = FRINGE_LENGTH_PX;
  const clothHeight = height - FRINGE_LENGTH_PX * 2;
  return (
    <svg
      aria-hidden="true"
      className="absolute overflow-visible"
      style={{ left: x, top: y, width, height }}
    >
      <defs>
        <pattern
          id={`${id}weave`}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 1.5h3M3 4.5h3" stroke={colors.throwEdge} opacity=".3" />
        </pattern>
      </defs>
      <rect
        x="3"
        y={top + 4}
        width={width}
        height={clothHeight}
        rx="2"
        fill={colors.shadow}
        opacity={SHADOW_OPACITY}
      />
      <path
        d={fringe}
        stroke={colors.throwEdge}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect
        y={top}
        width={width}
        height={clothHeight}
        rx="2"
        fill={colors.throw}
      />
      <rect
        y={top}
        width={width}
        height={clothHeight}
        rx="2"
        fill={`url(#${id}weave)`}
      />
      <path
        d={`M0 ${top + 3}H${width}M0 ${height - top - 3}H${width}`}
        stroke={colors.throwBand}
        strokeWidth="4"
      />
      <path
        d={`M0 ${top + 8}H${width}M0 ${height - top - 8}H${width}`}
        stroke={colors.throwBand}
        strokeWidth="1.5"
      />
    </svg>
  );
}

/** 寝る前のベッドの敷布。左上の明かりと、ゆるいしわだけにする。 */
function Ground() {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 size-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`${id}sheet`} x2="0" y2="1">
          <stop offset="0" stopColor={colors.sheetLight} />
          <stop offset=".45" stopColor={colors.sheet} />
          <stop offset="1" stopColor={colors.sheet} />
        </linearGradient>
        <radialGradient id={`${id}lamp`} cx=".1" cy="0" r=".7">
          <stop offset="0" stopColor={colors.lamp} />
          <stop offset="1" stopColor={colors.lamp} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}fold`} x2=".25" y2="1">
          <stop offset="0" stopColor={colors.sheetFold} stopOpacity=".4" />
          <stop offset="1" stopColor={colors.sheetFold} stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${id}sheet)`} />
      <rect width="100" height="100" fill={`url(#${id}lamp)`} />
      <g fill={`url(#${id}fold)`}>
        <path d="M0 30C22 27 30 17 58 18S88 13 100 10V17C84 20 74 23 56 23S20 34 0 36Z" />
        <path d="M0 62C30 58 62 66 100 55V62C64 71 32 64 0 69Z" />
        <path d="M0 95C32 88 58 97 100 89V95C60 101 34 94 0 100Z" />
      </g>
    </svg>
  );
}

export const world: PrototypeWorld = {
  Ground: memo(Ground),
  Frame: memo(Frame),
  Tray: memo(Tray),
  Piece: memo(Piece),
  Cover: memo(Cover),
};
