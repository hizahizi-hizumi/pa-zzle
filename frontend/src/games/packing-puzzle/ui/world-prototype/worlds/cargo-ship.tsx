import { memo, useId, useLayoutEffect, useMemo, useRef } from "react";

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

const sea = { near: "#cfdfe6", far: "#a3c1d0", ripple: "#ffffff" } as const;
const quay = {
  top: "#d6d3c8",
  pad: "#dedbd1",
  edge: "#a8a498",
  stain: "#c6c2b5",
  line: "#ffffff",
  fender: "#4d5558",
} as const;
const ship = {
  hull: "#2b3b4c",
  deck: "#6f8c7f",
  deckShade: "#566f64",
  deckLight: "#8ba698",
  rail: "#f4f5f0",
  coaming: "#d9dfdf",
  coamingShade: "#7d898d",
  floor: "#c3cbce",
  floorLine: "#9eaab0",
  gear: "#dcdccf",
  gearShade: "#a5a899",
  gearDark: "#43524c",
  port: "#d8412f",
  starboard: "#2f9e5b",
} as const;
const hatch = {
  plate: "#a65a43",
  light: "#c27a60",
  shade: "#83412f",
  mark: "#f3ede0",
  cleat: "#f2c230",
  lamp: "#ffe9a3",
} as const;
const crane = { yellow: "#f5c21b", dark: "#2a2f33" } as const;
const steel = { casting: "#dde2e3", hole: "#2a3136" } as const;
const SHADOW = "#0f2230";
const FOCUS = "#0b2a63";

type Livery = "band" | "slash" | "disc" | "diamond" | "ring" | "twin-slash";
type Paint = {
  main: string;
  rail: string;
  edge: string;
  mark: string;
  livery: Livery;
};

/** 甲板の緑と蓋のさび色は、設備と蓋に取っておき、荷には使わない。 */
const paints: readonly Paint[] = [
  {
    main: "#cf3f2e",
    rail: "#e8695a",
    edge: "#76190f",
    mark: "#fff4e6",
    livery: "band",
  },
  {
    main: "#2869b5",
    rail: "#5b94d6",
    edge: "#12365f",
    mark: "#ffffff",
    livery: "disc",
  },
  {
    main: "#efb92a",
    rail: "#ffd96c",
    edge: "#86600a",
    mark: "#3a3326",
    livery: "twin-slash",
  },
  {
    main: "#5cb0dc",
    rail: "#94d2f0",
    edge: "#235f80",
    mark: "#ffffff",
    livery: "diamond",
  },
  {
    main: "#303c63",
    rail: "#5a6997",
    edge: "#121930",
    mark: "#f3c33a",
    livery: "slash",
  },
  {
    main: "#ec7c23",
    rail: "#ffa75f",
    edge: "#87400a",
    mark: "#26365a",
    livery: "band",
  },
  {
    main: "#c23b82",
    rail: "#e272ab",
    edge: "#6a1743",
    mark: "#ffffff",
    livery: "ring",
  },
  {
    main: "#f1ecdf",
    rail: "#ffffff",
    edge: "#8b8470",
    mark: "#cf3f2e",
    livery: "slash",
  },
  {
    main: "#7657b0",
    rail: "#a088d3",
    edge: "#3b2668",
    mark: "#ffe08a",
    livery: "diamond",
  },
  {
    main: "#4b5157",
    rail: "#7d858c",
    edge: "#1e2225",
    mark: "#ff9a3d",
    livery: "disc",
  },
  {
    main: "#7c2b3c",
    rail: "#a95468",
    edge: "#3b0e19",
    mark: "#f6d9c4",
    livery: "twin-slash",
  },
  {
    main: "#f0afa0",
    rail: "#ffd2c7",
    edge: "#93564a",
    mark: "#303c63",
    livery: "ring",
  },
];

function getOutline(cells: readonly PackingPuzzleCell[], inset: number) {
  return createStraightOutlinePath(cells, inset);
}

function HarborGround() {
  const id = useId();
  return (
    <div className="relative size-full overflow-hidden">
      <svg aria-hidden="true" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id={`${id}sea`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={sea.near} />
            <stop offset="1" stopColor={sea.far} />
          </linearGradient>
          <pattern
            id={`${id}ripple`}
            width="310"
            height="270"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M22 58q14-7 28 0t28 0M196 24q10-5 20 0t20 0M118 142q16-7 32 0t32 0M262 176q11-5 22 0M30 222q11-5 22 0t22 0M204 246q13-6 26 0t26 0"
              fill="none"
              stroke={sea.ripple}
              strokeOpacity="0.42"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}sea)`} />
        {/* 題名と操作のアイコンの後ろには波を描かない。 */}
        <rect y="92" width="100%" height="100%" fill={`url(#${id}ripple)`} />
      </svg>
      {/* 岸壁は手元の荷置き場とつながる側（縦長なら下、横長なら右）に置く。 */}
      <div
        className="absolute inset-x-0 bottom-0 h-[12%] border-t-[5px] [@media(min-aspect-ratio:6/5)]:inset-y-0 [@media(min-aspect-ratio:6/5)]:right-0 [@media(min-aspect-ratio:6/5)]:left-auto [@media(min-aspect-ratio:6/5)]:h-auto [@media(min-aspect-ratio:6/5)]:w-[8%] [@media(min-aspect-ratio:6/5)]:border-t-0 [@media(min-aspect-ratio:6/5)]:border-l-[5px]"
        style={{
          backgroundColor: quay.top,
          borderColor: quay.edge,
          boxShadow: "0 0 0 3px rgb(255 255 255 / 0.35)",
        }}
      />
    </div>
  );
}

function QuayYard({ x, y, width, height }: WorldTrayProps) {
  const inset = 6;
  const corner = 26;
  const right = width - inset;
  const bottom = height - inset;
  return (
    <svg
      aria-hidden="true"
      className="absolute overflow-visible"
      style={{ left: x, top: y, width, height }}
      viewBox={`0 0 ${width} ${height}`}
    >
      <path
        d={`M${width * 0.08} -1H${width * 0.94}M-1 ${height * 0.12}V${height * 0.94}`}
        fill="none"
        stroke={quay.fender}
        strokeWidth={6}
        strokeDasharray="15 38"
      />
      <rect
        x={2}
        y={4}
        width={width}
        height={height}
        rx={5}
        fill={SHADOW}
        opacity={0.2}
      />
      <rect width={width} height={height} rx={5} fill={quay.edge} />
      <rect
        x={2}
        y={2}
        width={width - 4}
        height={height - 5}
        rx={4}
        fill={quay.pad}
      />
      {/* 荷を運ぶ車のタイヤの跡 */}
      <path
        d={`M${width * 0.04} ${height * 0.86}C${width * 0.35} ${height * 0.8} ${width * 0.55} ${height * 0.3} ${width * 0.97} ${height * 0.2}`}
        fill="none"
        stroke={quay.stain}
        strokeWidth={9}
        strokeOpacity={0.4}
      />
      <path
        d={`M${width * 0.08} ${height * 0.97}C${width * 0.42} ${height * 0.9} ${width * 0.62} ${height * 0.42} ${width * 0.98} ${height * 0.33}`}
        fill="none"
        stroke={quay.stain}
        strokeWidth={9}
        strokeOpacity={0.4}
      />
      <path
        d={`M${inset} ${inset + corner}V${inset}H${inset + corner}M${right - corner} ${inset}H${right}V${inset + corner}M${right} ${bottom - corner}V${bottom}H${right - corner}M${inset + corner} ${bottom}H${inset}V${bottom - corner}`}
        fill="none"
        stroke={quay.line}
        strokeWidth={4}
      />
      <path
        d={`M${inset + corner + 12} ${inset}H${right - corner - 12}M${inset + corner + 12} ${bottom}H${right - corner - 12}`}
        fill="none"
        stroke={quay.line}
        strokeWidth={2.5}
        strokeDasharray="16 12"
      />
    </svg>
  );
}

/** 上の辺をわずかに張り出して船首に、角の立った下の辺を船尾に見せる。張り出しは、題名に届かない高さに抑える。 */
function createHullPath(
  columns: number,
  rows: number,
  offset: number,
  bow: number,
): string {
  const left = -offset;
  const top = -offset;
  const right = columns + offset;
  const bottom = rows + offset;
  const shoulder = 0.62;
  const stern = 0.16;
  return `M${left} ${top + shoulder}Q${left} ${top} ${left + shoulder} ${top - bow * 0.3}Q${columns / 2} ${top - bow * 1.7} ${right - shoulder} ${top - bow * 0.3}Q${right} ${top} ${right} ${top + shoulder}V${bottom - stern}Q${right} ${bottom} ${right - stern} ${bottom}H${left + stern}Q${left} ${bottom} ${left} ${bottom - stern}Z`;
}

function getBow(cellPx: number): number {
  return Math.min(0.2, 8 / cellPx);
}

function getShipSvgProps({ frame, x, y, cellPx, rim }: WorldFrameProps) {
  const width = frame.columnCount * cellPx + rim * 2;
  const height = frame.rowCount * cellPx + rim * 2;
  const rimCells = rim / cellPx;
  return {
    "aria-hidden": true,
    className: "absolute overflow-visible",
    style: { left: x - rim, top: y - rim, width, height },
    viewBox: `${-rimCells} ${-rimCells} ${width / cellPx} ${height / cellPx}`,
  } as const;
}

function listFilledCells({ columnCount, openCells }: PackingPuzzleFrame) {
  return openCells.flatMap((open, index) =>
    open
      ? []
      : [{ row: Math.floor(index / columnCount), column: index % columnCount }],
  );
}

/** 通風筒・巻き上げ機・丸いハッチのどれか1つ。 */
function DeckGear({ row, column }: PackingPuzzleCell) {
  const kind = (row * 2 + column) % 3;
  return (
    <g transform={`translate(${column + 0.5} ${row + 0.5})`}>
      {kind === 0 && (
        <>
          <circle
            cx={0.05}
            cy={0.07}
            r={0.29}
            fill={ship.gearDark}
            opacity={0.45}
          />
          <circle r={0.28} fill={ship.gearShade} />
          <circle cx={-0.015} cy={-0.02} r={0.25} fill={ship.gear} />
          <circle r={0.15} fill={ship.gearDark} />
          <path
            d="M-0.14 -0.05H0.14M-0.14 0.05H0.14"
            stroke={ship.gearShade}
            strokeWidth={0.035}
          />
        </>
      )}
      {kind === 1 && (
        <>
          <rect
            x={-0.27}
            y={-0.2}
            width={0.64}
            height={0.5}
            rx={0.04}
            fill={ship.gearDark}
            opacity={0.45}
          />
          <rect
            x={-0.18}
            y={-0.18}
            width={0.36}
            height={0.36}
            fill={ship.gearDark}
          />
          <path
            d="M-0.12 -0.17V0.17M-0.04 -0.17V0.17M0.04 -0.17V0.17M0.12 -0.17V0.17"
            stroke={ship.gearShade}
            strokeWidth={0.05}
          />
          <rect
            x={-0.32}
            y={-0.25}
            width={0.14}
            height={0.5}
            rx={0.04}
            fill={ship.gear}
          />
          <rect
            x={0.18}
            y={-0.25}
            width={0.14}
            height={0.5}
            rx={0.04}
            fill={ship.gear}
          />
        </>
      )}
      {kind === 2 && (
        <>
          <rect
            x={-0.24}
            y={-0.22}
            width={0.56}
            height={0.56}
            rx={0.1}
            fill={ship.gearDark}
            opacity={0.45}
          />
          <rect
            x={-0.28}
            y={-0.28}
            width={0.56}
            height={0.56}
            rx={0.1}
            fill={ship.gearShade}
          />
          <rect
            x={-0.27}
            y={-0.27}
            width={0.51}
            height={0.51}
            rx={0.09}
            fill={ship.gear}
          />
          <circle
            r={0.14}
            fill="none"
            stroke={ship.gearDark}
            strokeWidth={0.05}
          />
          <path
            d="M-0.14 0H0.14M0 -0.14V0.14"
            stroke={ship.gearDark}
            strokeWidth={0.04}
          />
        </>
      )}
    </g>
  );
}

function ShipHold(props: WorldFrameProps) {
  const id = useId();
  const { frame, cellPx } = props;
  const { rowCount: rows, columnCount: columns } = frame;
  const rim = props.rim / cellPx;
  const bow = getBow(cellPx);
  const hullPath = createHullPath(columns, rows, rim, bow);
  const railPath = createHullPath(columns, rows, rim - 0.085, bow);
  const filledCells = listFilledCells(frame);
  const seams = listPackingPuzzleOpenCells(frame)
    .flatMap(({ row, column }) => [
      isPackingPuzzleOpenCell(frame, { row, column: column + 1 })
        ? `M${column + 1} ${row}v1`
        : "",
      isPackingPuzzleOpenCell(frame, { row: row + 1, column })
        ? `M${column} ${row + 1}h1`
        : "",
    ])
    .join("");
  const platePath =
    filledCells.length > 0 ? getOutline(filledCells, 0) : undefined;
  return (
    <svg {...getShipSvgProps(props)}>
      <clipPath id={`${id}hold`}>
        <rect width={columns} height={rows} />
      </clipPath>
      <path
        d={hullPath}
        transform="translate(0.11 0.15)"
        fill={SHADOW}
        opacity={0.3}
      />
      <path
        d={hullPath}
        fill="none"
        stroke={sea.ripple}
        strokeOpacity={0.6}
        strokeWidth={0.12}
      />
      <path d={hullPath} fill={ship.hull} />
      <path
        d={createHullPath(columns, rows, rim - 0.045, bow)}
        fill={ship.deck}
      />
      <path
        d={railPath}
        transform="translate(0.012 0.02)"
        fill="none"
        stroke={ship.deckShade}
        strokeWidth={0.045}
      />
      <path d={railPath} fill="none" stroke={ship.rail} strokeWidth={0.028} />
      <path
        d={railPath}
        fill="none"
        stroke={ship.rail}
        strokeWidth={0.075}
        strokeLinecap="round"
        strokeDasharray="0 0.5"
      />
      <rect
        x={-0.1}
        y={-0.1}
        width={columns + 0.2}
        height={rows + 0.2}
        rx={0.05}
        fill={ship.coaming}
      />
      <rect
        x={-0.06}
        y={-0.06}
        width={columns + 0.12}
        height={rows + 0.12}
        fill="none"
        stroke={ship.coamingShade}
        strokeWidth={0.035}
        strokeLinecap="round"
        strokeDasharray="0 0.25"
      />
      <rect
        x={-0.02}
        y={-0.02}
        width={columns + 0.04}
        height={rows + 0.04}
        fill={ship.hull}
      />
      <rect width={columns} height={rows} fill={ship.floor} />
      <path d={seams} stroke={ship.floorLine} strokeWidth={0.035} />
      <g clipPath={`url(#${id}hold)`}>
        <path
          d={`M0 0H${columns}V0.09H0.09V${rows}H0Z`}
          fill={SHADOW}
          opacity={0.28}
        />
        {platePath !== undefined && (
          <>
            <path
              d={platePath}
              transform="translate(0.06 0.08)"
              fillRule="evenodd"
              fill={SHADOW}
              opacity={0.3}
            />
            <path d={platePath} fillRule="evenodd" fill={ship.deckShade} />
            <path
              d={getOutline(filledCells, 0.045)}
              fillRule="evenodd"
              fill={ship.deckLight}
            />
            <path
              d={getOutline(filledCells, 0.075)}
              fillRule="evenodd"
              fill={ship.deck}
            />
          </>
        )}
      </g>
      {filledCells.map(({ row, column }) => (
        <DeckGear key={`${row},${column}`} row={row} column={column} />
      ))}
      <circle
        cx={-0.1}
        cy={0.12}
        r={0.075}
        fill={ship.port}
        stroke={ship.hull}
        strokeWidth={0.025}
      />
      <circle
        cx={columns + 0.1}
        cy={0.12}
        r={0.075}
        fill={ship.starboard}
        stroke={ship.hull}
        strokeWidth={0.025}
      />
    </svg>
  );
}

type Point = readonly [x: number, y: number];

/** 出っ張った角。角の金具とつり綱を付ける。 */
function listCorners(cells: readonly PackingPuzzleCell[]): Point[] {
  const occupied = new Set(cells.map(({ row, column }) => `${row},${column}`));
  return cells.flatMap(({ row, column }) =>
    ([-1, 1] as const).flatMap((vertical) =>
      ([-1, 1] as const).flatMap((horizontal): Point[] =>
        occupied.has(`${row + vertical},${column}`) ||
        occupied.has(`${row},${column + horizontal}`)
          ? []
          : [[column + 0.5 + horizontal * 0.395, row + 0.5 + vertical * 0.395]],
      ),
    ),
  );
}

/** 記号とつり具の中心。180度回して同じ形は、回しても記号が動かないよう真ん中に置く。 */
function getMarkPoint(shape: PackingPuzzleShape): Point {
  const { cells, rowCount, columnCount } = shape;
  const centerX =
    cells.reduce((sum, { column }) => sum + column + 0.5, 0) / cells.length;
  const centerY =
    cells.reduce((sum, { row }) => sum + row + 0.5, 0) / cells.length;
  const occupied = new Set(cells.map(({ row, column }) => `${row},${column}`));
  const symmetric = cells.every(({ row, column }) =>
    occupied.has(`${rowCount - 1 - row},${columnCount - 1 - column}`),
  );
  if (symmetric) {
    return [centerX, centerY];
  }
  const nearest = cells.toSorted(
    (first, second) =>
      Math.hypot(first.column + 0.5 - centerX, first.row + 0.5 - centerY) -
      Math.hypot(second.column + 0.5 - centerX, second.row + 0.5 - centerY),
  )[0]!;
  return [nearest.column + 0.5, nearest.row + 0.5];
}

function getTurnTransform(
  { rowCount, columnCount }: PackingPuzzleShape,
  quarterTurns: number,
): string | undefined {
  switch (quarterTurns) {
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

function LiveryMark({ livery, color }: { livery: Livery; color: string }) {
  switch (livery) {
    case "band":
      return <rect x={-9} y={-0.17} width={18} height={0.34} fill={color} />;
    case "slash":
      return <path d="M-3 3L3 -3" stroke={color} strokeWidth={0.34} />;
    case "twin-slash":
      return (
        <path
          d="M-3.24 2.76L2.76 -3.24M-2.76 3.24L3.24 -2.76"
          stroke={color}
          strokeWidth={0.2}
        />
      );
    case "disc":
      return <circle r={0.26} fill={color} />;
    case "diamond":
      return <path d="M0 -0.33L0.33 0L0 0.33L-0.33 0Z" fill={color} />;
    case "ring":
      return <circle r={0.22} fill="none" stroke={color} strokeWidth={0.12} />;
  }
}

/** 波板の溝。マスの境だけ深くして、筋の中からマスの数を読めるようにする。 */
function createRibPaths(rowCount: number, columnCount: number) {
  let ribs = "";
  let seams = "";
  for (let column = 0; column < columnCount; column += 1) {
    for (const ratio of [0.26, 0.5, 0.74]) {
      ribs += `M${column + ratio} 0V${rowCount}`;
    }
    if (column > 0) {
      seams += `M${column} 0V${rowCount}`;
    }
  }
  for (let row = 1; row < rowCount; row += 1) {
    seams += `M0 ${row}H${columnCount}`;
  }
  return { ribs, seams };
}

const thudKeyframes: Keyframe[] = [
  { transform: "scale(1.05)" },
  { transform: "scale(0.965)", offset: 0.45 },
  { transform: "scale(1.008)", offset: 0.75 },
  { transform: "none" },
];
const THUD_MS = 260;

function SteelContainer({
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
  const paint = paints[variant % paints.length]!;
  const { rowCount, columnCount } = shape;

  const art = useMemo(() => {
    const base = rotatePackingPuzzleShape(shape, (4 - rotation) % 4);
    return {
      turn: getTurnTransform(base, rotation),
      corners: listCorners(base.cells),
      mark: getMarkPoint(base),
      // 光はいつも左上から当たるので、逆さになった筋では明るい側を入れ替える。
      lightOffset: rotation < 2 ? 0.045 : -0.045,
      ...createRibPaths(base.rowCount, base.columnCount),
    };
  }, [shape, rotation]);
  const outline = useMemo(
    () => ({
      body: getOutline(shape.cells, 0.015),
      rail: getOutline(shape.cells, 0.05),
      panel: getOutline(shape.cells, 0.145),
    }),
    [shape],
  );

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
    body.animate(thudKeyframes, {
      duration: THUD_MS,
      easing: MOTION_EASING.standard,
    });
  }, [placed]);

  const [markX, markY] = art.mark;
  const shadow = lifted
    ? { transform: "translate(0.34px, 0.5px)", opacity: 0.32 }
    : placed
      ? { transform: "translate(0px, 0px)", opacity: 0 }
      : { transform: "translate(0.09px, 0.12px)", opacity: 0.42 };
  return (
    <svg
      aria-hidden="true"
      className="block overflow-visible"
      width={columnCount * cellPx}
      height={rowCount * cellPx}
      viewBox={`0 0 ${columnCount} ${rowCount}`}
    >
      <clipPath id={`${id}panel`}>
        <path d={outline.panel} />
      </clipPath>
      <g className="pointer-events-none">
        <path
          d={outline.body}
          className="motion-safe:transition-[transform,opacity] motion-safe:duration-150"
          style={shadow}
          fill={SHADOW}
        />
        <path
          d={outline.body}
          className="hidden group-focus-visible/cookie:inline"
          fill="none"
          stroke={FOCUS}
          strokeWidth={0.24}
          strokeLinejoin="round"
        />
      </g>
      <g ref={bodyRef} className="origin-center [transform-box:fill-box]">
        <path
          d={outline.body}
          fill={paint.edge}
          className={pressableByShape ? "pointer-events-auto" : undefined}
        />
        <g className="pointer-events-none">
          <path d={outline.rail} fill={paint.rail} />
          <g clipPath={`url(#${id}panel)`}>
            <path d={outline.panel} fill={paint.edge} />
            <path
              d={outline.panel}
              transform="translate(0.035 0.035)"
              fill={paint.main}
            />
            <g transform={art.turn}>
              <g transform={`translate(${markX} ${markY})`}>
                <LiveryMark livery={paint.livery} color={paint.mark} />
              </g>
              <path
                d={art.ribs}
                stroke={SHADOW}
                strokeOpacity={0.2}
                strokeWidth={0.06}
              />
              <path
                d={art.ribs}
                transform={`translate(${art.lightOffset * 1.3} 0)`}
                stroke="#ffffff"
                strokeOpacity={0.24}
                strokeWidth={0.05}
              />
              <path
                d={art.seams}
                stroke={paint.edge}
                strokeOpacity={0.6}
                strokeWidth={0.05}
              />
            </g>
          </g>
          <g transform={art.turn}>
            {art.corners.map(([x, y]) => (
              <g key={`${x},${y}`} transform={`translate(${x} ${y})`}>
                <rect
                  x={-0.085}
                  y={-0.085}
                  width={0.17}
                  height={0.17}
                  fill={steel.casting}
                  stroke={paint.edge}
                  strokeWidth={0.03}
                />
                <circle
                  r={0.042}
                  className="motion-safe:transition-[fill] motion-safe:duration-300"
                  style={{ fill: cleared ? crane.yellow : steel.hole }}
                />
              </g>
            ))}
            <g
              className="motion-safe:transition-opacity motion-safe:duration-150"
              style={{ opacity: lifted ? 1 : 0 }}
            >
              {art.corners.map(([x, y]) => (
                <path
                  key={`${x},${y}`}
                  d={`M${markX} ${markY}L${x} ${y}`}
                  stroke={crane.dark}
                  strokeWidth={0.045}
                />
              ))}
              <circle cx={markX} cy={markY} r={0.2} fill={crane.dark} />
              <circle cx={markX} cy={markY} r={0.165} fill={crane.yellow} />
              <circle cx={markX} cy={markY} r={0.065} fill={crane.dark} />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

const HATCH_CLOSE_MS = 300;
const HATCH_LOCK_MS = 160;

/** いかりの印が欠けないよう、設備の無い四角のうち、大きくて中央に近い所を選ぶ。 */
function findMarkArea(frame: PackingPuzzleFrame) {
  const { rowCount, columnCount } = frame;
  for (let size = Math.min(5, rowCount, columnCount); size > 1; size -= 1) {
    const candidates: { x: number; y: number; distance: number }[] = [];
    for (let row = 0; row + size <= rowCount; row += 1) {
      for (let column = 0; column + size <= columnCount; column += 1) {
        const open = Array.from({ length: size * size }, (_, index) => ({
          row: row + Math.floor(index / size),
          column: column + (index % size),
        })).every((cell) => isPackingPuzzleOpenCell(frame, cell));
        if (open) {
          const x = column + size / 2;
          const y = row + size / 2;
          candidates.push({
            x,
            y,
            distance: Math.hypot(x - columnCount / 2, y - rowCount / 2),
          });
        }
      }
    }
    const best = candidates.toSorted(
      (first, second) => first.distance - second.distance,
    )[0];
    if (best !== undefined) {
      return { x: best.x, y: best.y, size };
    }
  }
  return { x: columnCount / 2, y: rowCount / 2, size: 2 };
}

/** 左の船べりから、船尾へ向けて広がる泡。 */
function createWakePath(rows: number, rim: number, reach: number): string {
  const count = Math.round(rows * 1.5);
  const top = 0.4;
  const length = rows + rim - top;
  const edge = Array.from({ length: count }, (_, index) => {
    const ratio = (index + 1) / count;
    const x = -rim - 0.03 - (reach - 0.09) * ratio ** 1.4;
    return `A1 1 0 0 0 ${x} ${top + length * ratio}`;
  }).join("");
  const bottom = rows + rim;
  return `M${-rim} ${top}${edge}Q${-rim - reach * 0.7} ${bottom + reach * 0.6} ${-rim} ${bottom + reach * 0.3}Z`;
}

function createWashPath(
  columns: number,
  bottom: number,
  reach: number,
): string {
  const count = Math.round(columns * 1.5);
  const width = (columns - 0.1) / count;
  const edge = `a${width * 0.62} ${reach * 0.7} 0 0 1 ${-width} 0`.repeat(
    count,
  );
  return `M0.05 ${bottom}H${columns - 0.05}v${reach * 0.25}${edge}Z`;
}

function HatchCover(props: WorldCoverProps) {
  const id = useId();
  const rootRef = useRef<SVGSVGElement>(null);
  const { frame, cellPx, closing } = props;
  const { rowCount: rows, columnCount: columns } = frame;
  const rim = props.rim / cellPx;
  const middle = columns / 2;
  const reach = Math.min(0.3, 12 / cellPx);
  const mark = findMarkArea(frame);
  const markScale = mark.size * 0.36;
  const cleatRows = Array.from({ length: rows }, (_, row) => row).filter(
    (row) =>
      // いかりの印に重なる所は空ける。
      (Math.abs(mark.x - middle) > markScale ||
        Math.abs(row + 0.5 - mark.y) > markScale * 1.1) &&
      [middle - 0.3, middle + 0.3].every((x) =>
        isPackingPuzzleOpenCell(frame, { row, column: Math.floor(x) }),
      ),
  );
  const ribs = Array.from(
    { length: rows * 2 },
    (_, index) => `M0 ${index / 2 + 0.25}H${columns}`,
  ).join("");
  const bottom = rows + rim;

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (
      !closing ||
      typeof root?.animate !== "function" ||
      prefersReducedMotion()
    ) {
      return;
    }
    function animateAll(
      part: string,
      keyframes: Keyframe[],
      options: KeyframeAnimationOptions,
    ): Animation[] {
      return Array.from(
        root?.querySelectorAll(`[data-part="${part}"]`) ?? [],
        (element) =>
          element.animate(keyframes, { fill: "backwards", ...options }),
      );
    }
    const slide = { duration: HATCH_CLOSE_MS, easing: MOTION_EASING.exit };
    const afterClose = { delay: HATCH_CLOSE_MS, easing: MOTION_EASING.enter };
    const animations = [
      ...animateAll(
        "left",
        [{ transform: `translateX(${-middle}px)` }, { transform: "none" }],
        slide,
      ),
      ...animateAll(
        "right",
        [{ transform: `translateX(${middle}px)` }, { transform: "none" }],
        slide,
      ),
      ...animateAll(
        "cleat",
        [
          { transform: "rotate(90deg)", opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { ...afterClose, duration: HATCH_LOCK_MS },
      ),
      ...animateAll("light", [{ opacity: 0 }, { opacity: 1 }], {
        ...afterClose,
        delay: HATCH_CLOSE_MS + HATCH_LOCK_MS,
        duration: 200,
      }),
      ...animateAll(
        "wake",
        [
          { transform: "scaleY(0)", opacity: 0 },
          { opacity: 0.8, offset: 0.3 },
          { transform: "none", opacity: 0.8 },
        ],
        { ...afterClose, duration: 650 },
      ),
      ...animateAll("wash", [{ opacity: 0 }, { opacity: 0.8 }], {
        ...afterClose,
        duration: 650,
      }),
    ];
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [closing, middle]);

  const panels = [
    { part: "left", x: 0 },
    { part: "right", x: middle },
  ] as const;
  return (
    <svg ref={rootRef} {...getShipSvgProps(props)}>
      <defs>
        {/* 設備は蓋の上に出たまま残す。 */}
        <clipPath id={`${id}open`}>
          <path
            d={getOutline(listPackingPuzzleOpenCells(frame), -0.02)}
            clipRule="evenodd"
          />
        </clipPath>
        {panels.map(({ part, x }) => (
          <clipPath key={part} id={`${id}${part}`}>
            <rect x={x} width={middle} height={rows} />
          </clipPath>
        ))}
        <radialGradient id={`${id}lamp`}>
          <stop offset="0" stopColor={hatch.lamp} stopOpacity="0.95" />
          <stop offset="0.35" stopColor={hatch.lamp} stopOpacity="0.5" />
          <stop offset="1" stopColor={hatch.lamp} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g fill={sea.ripple}>
        {[-1, 1].map((side) => (
          <g
            key={side}
            transform={
              side === 1 ? `translate(${columns} 0) scale(-1 1)` : undefined
            }
          >
            <path
              data-part="wake"
              className="origin-top [transform-box:fill-box]"
              d={createWakePath(rows, rim, reach)}
              opacity={0.8}
            />
          </g>
        ))}
        <path
          data-part="wash"
          d={createWashPath(columns, bottom, reach)}
          opacity={0.8}
        />
      </g>
      <g clipPath={`url(#${id}open)`}>
        {panels.map(({ part, x }) => (
          // 切り抜きは扉と一緒に動かし、反対側の扉の絵が見えないようにする。
          <g key={part} data-part={part}>
            <g clipPath={`url(#${id}${part})`}>
              <rect x={x} width={middle} height={rows} fill={hatch.plate} />
              <path d={ribs} stroke={hatch.shade} strokeWidth={0.06} />
              <path
                d={ribs}
                transform="translate(0 0.055)"
                stroke={hatch.light}
                strokeWidth={0.04}
              />
              <rect
                x={x + 0.05}
                y={0.05}
                width={middle - 0.1}
                height={rows - 0.1}
                fill="none"
                stroke={hatch.light}
                strokeWidth={0.1}
              />
              <g
                transform={`translate(${mark.x} ${mark.y}) scale(${markScale})`}
                fill="none"
                stroke={hatch.mark}
                strokeWidth={0.17}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cy={-0.78} r={0.17} strokeWidth={0.13} />
                <path d="M0 -0.58V0.88M-0.42 -0.34H0.42M-0.82 0.22Q-0.7 0.88 0 0.92Q0.7 0.88 0.82 0.22" />
                <path
                  d="M-1 0.42L-0.82 0.18L-0.6 0.38M1 0.42L0.82 0.18L0.6 0.38"
                  strokeWidth={0.13}
                />
              </g>
              <rect
                x={x}
                width={middle}
                height={rows}
                fill="none"
                stroke={hatch.shade}
                strokeWidth={0.07}
              />
            </g>
          </g>
        ))}
        {cleatRows.map((row) => (
          <g key={row} transform={`translate(${middle} ${row + 0.5})`}>
            <g data-part="cleat">
              <rect
                x={-0.24}
                y={-0.05}
                width={0.52}
                height={0.16}
                rx={0.06}
                fill={SHADOW}
                opacity={0.35}
              />
              <rect
                x={-0.27}
                y={-0.08}
                width={0.54}
                height={0.16}
                rx={0.06}
                fill={hatch.cleat}
                stroke={hatch.shade}
                strokeWidth={0.03}
              />
              <circle r={0.045} fill={hatch.shade} />
            </g>
          </g>
        ))}
      </g>
      <g data-part="light">
        {[
          [-0.13, rows * 0.36],
          [-0.13, rows * 0.72],
          [columns + 0.13, rows * 0.36],
          [columns + 0.13, rows * 0.72],
          [columns * 0.25, -0.13],
          [columns * 0.75, -0.13],
          [columns * 0.25, rows + 0.13],
          [columns * 0.75, rows + 0.13],
        ].map(([x, y]) => (
          <g key={`${x},${y}`}>
            <circle cx={x} cy={y} r={0.5} fill={`url(#${id}lamp)`} />
            <circle cx={x} cy={y} r={0.07} fill="#fffbe6" />
          </g>
        ))}
      </g>
    </svg>
  );
}

export const world: PrototypeWorld = {
  Ground: memo(HarborGround),
  Frame: memo(ShipHold),
  Tray: memo(QuayYard),
  Piece: memo(SteelContainer),
  Cover: memo(HatchCover),
};
