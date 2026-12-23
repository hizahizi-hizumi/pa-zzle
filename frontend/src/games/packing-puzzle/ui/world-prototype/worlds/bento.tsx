import {
  memo,
  type ReactNode,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";

import {
  isPackingPuzzleOpenCell,
  listPackingPuzzleOpenCells,
} from "@/games/packing-puzzle/puzzle/board";
import {
  type PackingPuzzleCell,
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

const colors = {
  counter: "#faf5e8",
  counterShade: "#ebe1cb",
  shadow: "rgb(48 32 22 / 0.26)",
  lacquer: "#241c1d",
  lacquerLight: "#5b4a48",
  lacquerDeep: "#120d0e",
  vermilion: "#a93b2a",
  vermilionShade: "#8a2c20",
  vermilionLine: "#d98468",
  gold: "#d9ad55",
  leaf: "#5f7d50",
  leafVein: "#7a9868",
  cup: "#d3c9a6",
  cupPleat: "#a89c76",
  enamel: "#c3d3da",
  enamelShade: "#98adb8",
  enamelRim: "#f7f8f4",
  enamelLine: "#35557c",
  focus: "#1d4f9e",
  cloth: "#f6efdf",
  clothShade: "#d9cdb4",
  clothDot: "#34548a",
} as const;

type Point = { x: number; y: number };

function format(value: number): string {
  return value.toFixed(3);
}

/** 外周の曲がり角を丸めた線。出っ張る角と、へこむ角の丸みを別に決める。 */
function createRoundedOutlinePath(
  cells: readonly PackingPuzzleCell[],
  inset: number,
  convexRadius: number,
  concaveRadius: number,
): string {
  return createStraightOutlinePath(cells, inset)
    .split("Z")
    .filter((loop) => loop !== "")
    .map((loop) => {
      const points = loop
        .slice(1)
        .split("L")
        .map((pair): Point => {
          const [x, y] = pair.split(" ").map(Number);
          return { x: x!, y: y! };
        });
      const corners = points.map((point, index) => {
        const previous = points.at(index - 1)!;
        const next = points[(index + 1) % points.length]!;
        const incomingLength = Math.hypot(
          point.x - previous.x,
          point.y - previous.y,
        );
        const outgoingLength = Math.hypot(next.x - point.x, next.y - point.y);
        const incoming = {
          x: (point.x - previous.x) / incomingLength,
          y: (point.y - previous.y) / incomingLength,
        };
        const outgoing = {
          x: (next.x - point.x) / outgoingLength,
          y: (next.y - point.y) / outgoingLength,
        };
        const convex = incoming.x * outgoing.y - incoming.y * outgoing.x > 0;
        const radius = Math.min(
          convex ? convexRadius : concaveRadius,
          incomingLength / 2,
          outgoingLength / 2,
        );
        const start = `${format(point.x - incoming.x * radius)} ${format(point.y - incoming.y * radius)}`;
        const end = `${format(point.x + outgoing.x * radius)} ${format(point.y + outgoing.y * radius)}`;
        return `${start}Q${format(point.x)} ${format(point.y)} ${end}`;
      });
      return `M${corners.join("L")}Z`;
    })
    .join("");
}

/** 同じピースは、いつ描いても同じ絵にする。 */
function createRandom(seed: number): () => number {
  let state = seed * 7919 + 17;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

type FoodArt = {
  /** 回す前の形のマス。絵は形と一緒に回る。 */
  cells: readonly PackingPuzzleCell[];
  random: () => number;
  facePath: string;
};

type Food = {
  /** 隣との境になる、濃い縁の色。 */
  edge: string;
  face: string;
  /** マスの境の浅いくぼみの色。 */
  crease: string;
  /** 左上の光の濃さ。黒い物は弱めて、灰色に見せない。 */
  gloss?: number;
  paint: (art: FoodArt) => ReactNode;
};

function scatter(
  { cells, random }: FoodArt,
  countPerCell: number,
  draw: (x: number, y: number) => string,
): string {
  return cells
    .flatMap(({ row, column }) =>
      Array.from({ length: countPerCell }, () =>
        draw(column + random(), row + random()),
      ),
    )
    .join("");
}

/** 向きのそろわない短い筋。米粒・衣・ひじきなどに使う。 */
function scatterStrands(
  art: FoodArt,
  countPerCell: number,
  length: number,
  bend = 0,
): string {
  return scatter(art, countPerCell, (x, y) => {
    const angle = art.random() * Math.PI * 2;
    const dx = Math.cos(angle) * length;
    const dy = Math.sin(angle) * length;
    return `M${format(x - dx / 2)} ${format(y - dy / 2)}q${format(dx / 2 - dy * bend)} ${format(dy / 2 + dx * bend)} ${format(dx)} ${format(dy)}`;
  });
}

function circlePath(x: number, y: number, radius: number): string {
  return `M${format(x - radius)} ${format(y)}a${radius} ${radius} 0 1 0 ${radius * 2} 0a${radius} ${radius} 0 1 0 ${-radius * 2} 0`;
}

type CellPair = {
  from: PackingPuzzleCell;
  to: PackingPuzzleCell;
};

function listAdjacentPairs(cells: readonly PackingPuzzleCell[]): CellPair[] {
  return cells.flatMap((from) =>
    cells
      .filter(
        (to) =>
          (to.row === from.row && to.column === from.column + 1) ||
          (to.column === from.column && to.row === from.row + 1),
      )
      .map((to) => ({ from, to })),
  );
}

/** 2×2 に広がった所の芯に描く、厚焼き卵の巻き目。 */
function createEggRollPath(cells: readonly PackingPuzzleCell[]): string {
  const has = (row: number, column: number) =>
    cells.some((cell) => cell.row === row && cell.column === column);
  return cells
    .filter(
      ({ row, column }) =>
        has(row, column + 1) &&
        has(row + 1, column) &&
        has(row + 1, column + 1),
    )
    .map(
      ({ row, column }) =>
        `M${column + 0.72} ${row + 1.22}V${row + 0.86}Q${column + 0.72} ${row + 0.72} ${column + 0.86} ${row + 0.72}H${column + 1.14}Q${column + 1.28} ${row + 0.72} ${column + 1.28} ${row + 0.86}V${row + 1.14}Q${column + 1.28} ${row + 1.28} ${column + 1.14} ${row + 1.28}H${column + 0.94}V${row + 1}`,
    )
    .join("");
}

/** マスの境の真ん中だけに引く、数えるための短い線。 */
function createCreasePath(cells: readonly PackingPuzzleCell[]): string {
  return listAdjacentPairs(cells)
    .map(({ from, to }) =>
      from.row === to.row
        ? `M${to.column} ${to.row + 0.27}v0.46`
        : `M${to.column + 0.27} ${to.row}h0.46`,
    )
    .join("");
}

function ShrimpTail({ cells }: { cells: readonly PackingPuzzleCell[] }) {
  const pairs = listAdjacentPairs(cells);
  for (const cell of cells) {
    const neighbors = pairs.flatMap(({ from, to }) =>
      from === cell ? [to] : to === cell ? [from] : [],
    );
    if (neighbors.length === 1) {
      const neighbor = neighbors[0]!;
      const degrees =
        (Math.atan2(cell.row - neighbor.row, cell.column - neighbor.column) *
          180) /
        Math.PI;
      return (
        <g
          transform={`translate(${cell.column + 0.5} ${cell.row + 0.5}) rotate(${degrees})`}
        >
          <path
            d="M-0.02 0Q0.1-0.2 0.2-0.5L0.5-0.5V0.5L0.2 0.5Q0.1 0.2-0.02 0Z"
            fill="#d9482b"
          />
          <path
            d="M0.04 0H0.5M0.1-0.09L0.5-0.27M0.1 0.09L0.5 0.27"
            fill="none"
            stroke="#f6a07c"
            strokeWidth={0.045}
          />
        </g>
      );
    }
  }
  return null;
}

const stroke = { fill: "none", strokeLinecap: "round" } as const;

const foods: readonly Food[] = [
  // 卵焼き: 巻きの層が形の輪郭に沿う。
  {
    edge: "#a8661b",
    face: "#f9d24f",
    crease: "#d8962a",
    paint: (art) => (
      <>
        <path
          d={art.facePath}
          {...stroke}
          stroke="#e2a236"
          strokeWidth={0.12}
        />
        <path
          d={createRoundedOutlinePath(art.cells, 0.21, 0.14, 0.12)}
          {...stroke}
          stroke="#e5a936"
          strokeWidth={0.045}
        />
        <path
          d={createRoundedOutlinePath(art.cells, 0.34, 0.1, 0.14)}
          {...stroke}
          stroke="#e9b340"
          strokeWidth={0.04}
        />
        <path
          d={scatterStrands(art, 1, 0.24, 0.2)}
          {...stroke}
          stroke="#d08a2c"
          strokeWidth={0.1}
          opacity={0.32}
        />
      </>
    ),
  },
  // ごはんと黒ごま
  {
    edge: "#a99c84",
    face: "#fdfaf1",
    crease: "#cfc5b0",
    paint: (art) => (
      <>
        <path
          d={scatterStrands(art, 16, 0.1)}
          {...stroke}
          stroke="#e4dcc9"
          strokeWidth={0.05}
        />
        <path
          d={scatterStrands(art, 9, 0.09)}
          {...stroke}
          stroke="#ffffff"
          strokeWidth={0.055}
        />
        <path
          d={scatterStrands(art, 5, 0.055)}
          {...stroke}
          stroke="#2d2623"
          strokeWidth={0.05}
        />
      </>
    ),
  },
  // 焼き鮭: 脂の筋と焼き目
  {
    edge: "#9c4526",
    face: "#f58e66",
    crease: "#cf6540",
    paint: (art) => (
      <>
        <path
          d={Array.from({ length: 30 }, (_, index) => {
            const start = index * 0.36 - 5;
            return `M${format(start)} 0q0.75 0.35 1 1t1 1t1 1t1 1t1 1t1 1`;
          }).join("")}
          {...stroke}
          stroke="#ffd9c2"
          strokeWidth={0.06}
        />
        <path
          d={art.facePath}
          {...stroke}
          stroke="#b9572f"
          strokeWidth={0.13}
          opacity={0.75}
        />
        <path
          d={scatterStrands(art, 2, 0.13, 0.2)}
          {...stroke}
          stroke="#a94a26"
          strokeWidth={0.07}
          opacity={0.5}
        />
      </>
    ),
  },
  // ほうれん草のおひたし: 葉と茎、かつお節
  {
    edge: "#173f1d",
    face: "#2f7432",
    crease: "#174a20",
    paint: (art) => (
      <>
        <path
          d={scatterStrands(art, 8, 0.42, 0.25)}
          {...stroke}
          stroke="#1f5a28"
          strokeWidth={0.1}
        />
        <path
          d={scatterStrands(art, 7, 0.4, 0.3)}
          {...stroke}
          stroke="#4f9a3c"
          strokeWidth={0.07}
        />
        <path
          d={scatterStrands(art, 4, 0.38, 0.22)}
          {...stroke}
          stroke="#a4cf6a"
          strokeWidth={0.045}
        />
        <path
          d={scatterStrands(art, 2, 0.13, 0.4)}
          {...stroke}
          stroke="#e9c39c"
          strokeWidth={0.055}
        />
      </>
    ),
  },
  // かまぼこ: 輪郭に沿うピンクの皮
  {
    edge: "#b2476a",
    face: "#fffaf4",
    crease: "#e6cfcb",
    paint: (art) => (
      <>
        <path
          d={art.facePath}
          {...stroke}
          stroke="#f58fae"
          strokeWidth={0.34}
        />
        <path
          d={createRoundedOutlinePath(art.cells, 0.24, 0.12, 0.14)}
          {...stroke}
          stroke="#fbc9d5"
          strokeWidth={0.035}
        />
      </>
    ),
  },
  // のり巻き: のり・酢飯・きゅうりと卵の芯
  {
    edge: "#0f1512",
    face: "#fbf7ea",
    crease: "#cfc4a6",
    gloss: 0.4,
    paint: (art) => (
      <>
        <path
          d={scatterStrands(art, 14, 0.09)}
          {...stroke}
          stroke="#ddd4bf"
          strokeWidth={0.045}
        />
        <path
          d={art.facePath}
          {...stroke}
          stroke="#1c2a22"
          strokeWidth={0.28}
        />
        <path
          d={createRoundedOutlinePath(art.cells, 0.4, 0.1, 0.12)}
          fill="#f4c53d"
          stroke="#569a45"
          strokeWidth={0.1}
          strokeLinejoin="round"
        />
        <path
          d={createRoundedOutlinePath(art.cells, 0.47, 0.03, 0.12)}
          {...stroke}
          stroke="#ee7f92"
          strokeWidth={0.07}
        />
        <path
          d={createEggRollPath(art.cells)}
          {...stroke}
          stroke="#d99a2b"
          strokeWidth={0.05}
        />
      </>
    ),
  },
  // ハンバーグ: 粗びきの焼き目の上に、つやのあるソースとパセリ
  {
    edge: "#3a1a0c",
    face: "#a4643a",
    crease: "#5b2410",
    gloss: 0.5,
    paint: (art) => (
      <>
        <path
          d={scatterStrands(art, 12, 0.06)}
          {...stroke}
          stroke="#7a4323"
          strokeWidth={0.08}
        />
        <path
          d={scatterStrands(art, 8, 0.04)}
          {...stroke}
          stroke="#c98a58"
          strokeWidth={0.07}
        />
        <path
          d={createRoundedOutlinePath(art.cells, 0.25, 0.22, 0.16)}
          fill="#8b3d1b"
          stroke="#63230e"
          strokeWidth={0.04}
        />
        <path
          d={scatterStrands(art, 2, 0.17, 0.25)}
          {...stroke}
          stroke="#dd8850"
          strokeWidth={0.05}
        />
        <path
          d={scatterStrands(art, 3, 0.03)}
          {...stroke}
          stroke="#8fbf4d"
          strokeWidth={0.055}
        />
      </>
    ),
  },
  // えびフライ: 粗い衣と、端の1か所だけの尾
  {
    edge: "#85450f",
    face: "#dd9032",
    crease: "#a55c17",
    paint: (art) => (
      <>
        <path
          d={scatterStrands(art, 14, 0.13, 0.3)}
          {...stroke}
          stroke="#b96a1d"
          strokeWidth={0.055}
        />
        <path
          d={scatterStrands(art, 16, 0.11, 0.3)}
          {...stroke}
          stroke="#f8cd7c"
          strokeWidth={0.055}
        />
        <ShrimpTail cells={art.cells} />
      </>
    ),
  },
  // れんこん: 1枚の輪切りに、大小の穴
  {
    edge: "#8d7350",
    face: "#ead9b6",
    crease: "none",
    paint: (art) => {
      const centers = art.cells
        .map(({ row, column }) => circlePath(column + 0.5, row + 0.5, 0.16))
        .join("");
      const between = listAdjacentPairs(art.cells)
        .map(({ from, to }) => {
          const x = (from.column + to.column) / 2 + 0.5;
          const y = (from.row + to.row) / 2 + 0.5;
          return from.row === to.row
            ? circlePath(x, y - 0.23, 0.1) + circlePath(x, y + 0.23, 0.1)
            : circlePath(x - 0.23, y, 0.1) + circlePath(x + 0.23, y, 0.1);
        })
        .join("");
      return (
        <>
          <path
            d={art.facePath}
            {...stroke}
            stroke="#cfb281"
            strokeWidth={0.14}
          />
          <path
            d={centers + between}
            fill="#6f5130"
            stroke="#fbf0d8"
            strokeWidth={0.035}
          />
        </>
      );
    },
  },
  // ひじき: にんじん・枝豆入り
  {
    edge: "#100c0c",
    face: "#2b2423",
    crease: "#0f0b0b",
    gloss: 0.45,
    paint: (art) => (
      <>
        <path
          d={scatterStrands(art, 13, 0.3, 0.3)}
          {...stroke}
          stroke="#584b48"
          strokeWidth={0.05}
        />
        <path
          d={scatterStrands(art, 5, 0.26, 0.3)}
          {...stroke}
          stroke="#8a7a72"
          strokeWidth={0.03}
        />
        <path
          d={scatterStrands(art, 2, 0.2)}
          {...stroke}
          stroke="#f58a2c"
          strokeWidth={0.085}
        />
        <path
          d={scatterStrands(art, 1, 0.07)}
          {...stroke}
          stroke="#9ccc4e"
          strokeWidth={0.15}
        />
      </>
    ),
  },
  // しば漬け
  {
    edge: "#4d1647",
    face: "#a34597",
    crease: "#6c2263",
    paint: (art) => (
      <>
        <path
          d={scatterStrands(art, 8, 0.3, 0.2)}
          {...stroke}
          stroke="#7c2c72"
          strokeWidth={0.09}
        />
        <path
          d={scatterStrands(art, 6, 0.26, 0.2)}
          {...stroke}
          stroke="#d98acb"
          strokeWidth={0.055}
        />
      </>
    ),
  },
  // 枝豆
  {
    edge: "#5c7a1c",
    face: "#b9d95b",
    crease: "#84a332",
    paint: (art) => (
      <>
        <path
          d={scatterStrands(art, 5, 0.1)}
          {...stroke}
          stroke="#8fb43a"
          strokeWidth={0.27}
        />
        <path
          d={scatterStrands(art, 5, 0.1)}
          {...stroke}
          stroke="#d5ed86"
          strokeWidth={0.2}
        />
      </>
    ),
  },
];

const EDGE_INSET_CELLS = 0.035;
const FACE_INSET_CELLS = 0.075;
/** 置いた後に、縁を外へ広げて隣とのすき間を無くす幅。 */
const NESTLED_STROKE_CELLS = 0.06;

const nestleKeyframes: Keyframe[] = [
  { transform: "scale(1.05)" },
  { transform: "scale(0.965)", offset: 0.45 },
  { transform: "none" },
];

/** 回す前の座標を、今の向きの座標へ移す。 */
function getTurnTransform(
  quarterTurns: number,
  { rowCount, columnCount }: { rowCount: number; columnCount: number },
): string | undefined {
  switch (quarterTurns) {
    case 1:
      return `matrix(0 1 -1 0 ${rowCount} 0)`;
    case 2:
      return `matrix(-1 0 0 -1 ${columnCount} ${rowCount})`;
    case 3:
      return `matrix(0 -1 1 0 0 ${columnCount})`;
    default:
      return undefined;
  }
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
  const clipId = useId();
  const bodyRef = useRef<SVGGElement>(null);
  const wasPlacedRef = useRef(placed);
  const foodIndex = variant % foods.length;
  const food = foods[foodIndex]!;

  const art = useMemo(() => {
    const { cells } = shape;
    const quarterTurns = rotation % 4;
    const baseShape = rotatePackingPuzzleShape(shape, (4 - quarterTurns) % 4);
    return {
      edgePath: createRoundedOutlinePath(cells, EDGE_INSET_CELLS, 0.15, 0.05),
      facePath: createRoundedOutlinePath(cells, FACE_INSET_CELLS, 0.12, 0.08),
      creasePath: createCreasePath(cells),
      texture: (
        <g transform={getTurnTransform(quarterTurns, baseShape)}>
          {foods[foodIndex]!.paint({
            cells: baseShape.cells,
            random: createRandom(foodIndex + 1),
            facePath: createRoundedOutlinePath(
              baseShape.cells,
              FACE_INSET_CELLS,
              0.12,
              0.08,
            ),
          })}
        </g>
      ),
    };
  }, [shape, rotation, foodIndex]);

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
    body.animate(nestleKeyframes, {
      duration: 300,
      delay: 60,
      easing: MOTION_EASING.standard,
    });
  }, [placed]);

  const transition =
    "motion-safe:transition-[transform,stroke-width,opacity] motion-safe:duration-200 motion-reduce:transition-none";
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none block overflow-visible"
      width={shape.columnCount * cellPx}
      height={shape.rowCount * cellPx}
      viewBox={`0 0 ${shape.columnCount} ${shape.rowCount}`}
    >
      <clipPath id={clipId}>
        <path d={art.facePath} />
      </clipPath>
      <path
        d={art.edgePath}
        className={transition}
        fill={colors.shadow}
        style={{
          transform: lifted
            ? "translate(0.14px, 0.22px)"
            : placed
              ? "translate(0px, 0px)"
              : "translate(0.05px, 0.08px)",
        }}
      />
      <path
        d={art.edgePath}
        className="hidden group-focus-visible/cookie:inline"
        fill="none"
        stroke={colors.focus}
        strokeWidth={0.26}
        strokeLinejoin="round"
      />
      <g ref={bodyRef} className="origin-center [transform-box:fill-box]">
        <path
          d={art.edgePath}
          className={transition}
          fill={food.edge}
          stroke={food.edge}
          strokeLinejoin="round"
          style={{
            strokeWidth: placed ? NESTLED_STROKE_CELLS : 0,
            pointerEvents: pressableByShape ? "auto" : "none",
          }}
        />
        <g clipPath={`url(#${clipId})`}>
          <path d={art.facePath} fill={food.face} />
          {art.texture}
          <path
            d={art.creasePath}
            className={transition}
            {...stroke}
            stroke={food.crease}
            strokeWidth={0.045}
            opacity={cleared ? 0.3 : 0.85}
          />
          {/* 線を右下へずらし、左と上の縁の内側にだけ光を残す。影は逆にずらす。 */}
          <path
            d={art.facePath}
            transform="translate(-0.035 -0.045)"
            {...stroke}
            stroke="#2a1208"
            strokeWidth={0.1}
            opacity={0.26}
          />
          <path
            d={art.facePath}
            className={transition}
            transform="translate(0.035 0.045)"
            {...stroke}
            stroke="#ffffff"
            strokeWidth={0.09}
            opacity={(food.gloss ?? 1) * (placed && !cleared ? 0.3 : 0.62)}
          />
        </g>
      </g>
    </svg>
  );
}

const CUP_PLEAT_COUNT = 16;
const cupPath = `M${Array.from({ length: CUP_PLEAT_COUNT * 2 }, (_, index) => {
  const radius = index % 2 === 0 ? 0.43 : 0.385;
  const angle = (index / CUP_PLEAT_COUNT) * Math.PI;
  return `${format(0.5 + radius * Math.cos(angle))} ${format(0.5 + radius * Math.sin(angle))}`;
}).join("L")}Z`;
const cupPleatPath = Array.from({ length: CUP_PLEAT_COUNT }, (_, index) => {
  const angle = ((index + 0.5) / CUP_PLEAT_COUNT) * Math.PI * 2;
  const x = Math.cos(angle);
  const y = Math.sin(angle);
  return `M${format(0.5 + x * 0.3)} ${format(0.5 + y * 0.3)}L${format(0.5 + x * 0.39)} ${format(0.5 + y * 0.39)}`;
}).join("");

const garnishes: readonly ReactNode[] = [
  <g key="quail-egg">
    <circle cx={0.5} cy={0.5} r={0.27} fill="#f1ead4" />
    <circle cx={0.5} cy={0.5} r={0.15} fill="#e3a63a" />
    <circle cx={0.46} cy={0.45} r={0.045} fill="#fbdc8c" />
  </g>,
  <g key="tomato">
    <circle cx={0.5} cy={0.5} r={0.27} fill="#c23f30" />
    <path
      d="M0.5 0.5L0.36 0.42M0.5 0.5L0.62 0.38M0.5 0.5L0.64 0.58M0.5 0.5L0.5 0.66M0.5 0.5L0.36 0.58"
      stroke="#5c8a3c"
      strokeWidth={0.05}
      strokeLinecap="round"
    />
    <ellipse
      cx={0.39}
      cy={0.35}
      rx={0.055}
      ry={0.035}
      fill="#f7b5a4"
      transform="rotate(-35 0.39 0.35)"
    />
  </g>,
  <g key="pickled-plum">
    <circle cx={0.5} cy={0.5} r={0.26} fill="#a83246" />
    <path
      d="M0.36 0.44q0.08 0.05 0.06 0.16M0.5 0.32q0.02 0.1-0.03 0.17M0.63 0.42q-0.08 0.06-0.05 0.17M0.46 0.66q0.05-0.05 0.12-0.03"
      fill="none"
      stroke="#7a1f33"
      strokeWidth={0.035}
      strokeLinecap="round"
    />
    <circle cx={0.42} cy={0.37} r={0.04} fill="#e39aa4" />
  </g>,
];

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
  const gridPath = listPackingPuzzleOpenCells(frame)
    .flatMap(({ row, column }) => [
      isPackingPuzzleOpenCell(frame, { row, column: column + 1 })
        ? `M${column + 1} ${row}v1`
        : "",
      isPackingPuzzleOpenCell(frame, { row: row + 1, column })
        ? `M${column} ${row + 1}h1`
        : "",
    ])
    .join("");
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
      <linearGradient id={`${id}floor`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={colors.vermilionShade} />
        <stop offset="0.3" stopColor={colors.vermilion} />
        <stop offset="1" stopColor={colors.vermilion} />
      </linearGradient>
      <rect
        x={-rimCells + 0.1}
        y={-rimCells + 0.15}
        width={width}
        height={height}
        rx={0.42}
        fill={colors.shadow}
      />
      <BoxRim x={-rimCells} y={-rimCells} width={width} height={height} />
      <rect width={columnCount} height={rowCount} fill={`url(#${id}floor)`} />
      {/* 縁の内側に落ちる影 */}
      <path
        d={`M0 ${rowCount}V0H${columnCount}V0.1H0.08V${rowCount}Z`}
        fill={colors.lacquerDeep}
        opacity={0.3}
      />
      <path
        d={gridPath}
        fill="none"
        stroke={colors.vermilionLine}
        strokeWidth={0.03}
        opacity={0.75}
      />
      <rect
        x={-0.01}
        y={-0.01}
        width={columnCount + 0.02}
        height={rowCount + 0.02}
        fill="none"
        stroke={colors.lacquerDeep}
        strokeWidth={0.05}
      />
      {filledCells.length > 0 && (
        <path
          d={createRoundedOutlinePath(filledCells, 0.03, 0.14, 0.05)}
          fillRule="evenodd"
          fill={colors.leaf}
        />
      )}
      {filledCells.map(({ row, column }) => (
        <g key={`${row},${column}`} transform={`translate(${column} ${row})`}>
          <path
            d="M0.07 0.3L0.3 0.07M0.07 0.52L0.52 0.07M0.48 0.93L0.93 0.48M0.7 0.93L0.93 0.7"
            stroke={colors.leafVein}
            strokeWidth={0.03}
          />
          <path
            d={cupPath}
            transform="translate(0.03 0.04)"
            fill={colors.shadow}
          />
          <path d={cupPath} fill={colors.cup} />
          <path d={cupPleatPath} stroke={colors.cupPleat} strokeWidth={0.03} />
          <circle cx={0.52} cy={0.53} r={0.28} fill={colors.cupPleat} />
          {garnishes[(row * 2 + column) % garnishes.length]}
        </g>
      ))}
    </svg>
  );
}

/** 黒漆の面。箱の縁と蓋で同じ描き方にする。 */
function BoxRim({
  x,
  y,
  width,
  height,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
}) {
  return (
    <>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={0.4}
        fill={colors.lacquer}
      />
      <rect
        x={x + 0.035}
        y={y + 0.035}
        width={width - 0.07}
        height={height - 0.07}
        rx={0.37}
        fill="none"
        stroke={colors.lacquerLight}
        strokeWidth={0.05}
      />
      <rect
        x={x + 0.14}
        y={y + 0.14}
        width={width - 0.28}
        height={height - 0.28}
        rx={0.27}
        fill="none"
        stroke={colors.gold}
        strokeWidth={0.03}
      />
    </>
  );
}

/** ほうろうのバット。 */
function Tray({ x, y, width, height }: WorldTrayProps) {
  return (
    <svg
      aria-hidden="true"
      className="absolute overflow-visible"
      style={{ left: x, top: y, width, height }}
    >
      <rect
        x={4}
        y={6}
        width={width}
        height={height}
        rx={16}
        fill={colors.shadow}
      />
      <rect width={width} height={height} rx={16} fill={colors.enamelLine} />
      <rect
        x={2}
        y={2}
        width={width - 4}
        height={height - 4}
        rx={14}
        fill={colors.enamelRim}
      />
      <rect
        x={7}
        y={7}
        width={width - 14}
        height={height - 14}
        rx={10}
        fill={colors.enamelShade}
      />
      <rect
        x={10}
        y={11}
        width={width - 17}
        height={height - 18}
        rx={9}
        fill={colors.enamel}
      />
    </svg>
  );
}

/** 朝の窓の光が斜めに差す調理台。 */
function Ground() {
  return (
    <div
      className="size-full"
      style={{
        backgroundColor: colors.counter,
        // 上と下の端は、画面の外側の色へつなげる。
        backgroundImage: `linear-gradient(180deg, ${colors.counter} 0 70px, transparent 230px, transparent 82%, ${colors.counter}), linear-gradient(118deg, ${colors.counterShade} 0 14%, transparent 17% 35%, ${colors.counterShade} 37% 41%, transparent 43% 61%, ${colors.counterShade} 65%)`,
      }}
    />
  );
}

const LID_CLOSE_MS = 300;

/** 梅の花の蒔絵。 */
function PlumBlossom({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path
        d={Array.from({ length: 5 }, (_, index) => {
          const angle = ((index * 72 - 90) * Math.PI) / 180;
          return circlePath(
            Math.cos(angle) * 0.25,
            Math.sin(angle) * 0.25,
            0.22,
          );
        }).join("")}
        fill={colors.gold}
      />
      <circle r={0.1} fill={colors.lacquer} />
    </g>
  );
}

function Cover({ frame, x, y, cellPx, rim, closing }: WorldCoverProps) {
  const id = useId();
  const lidRef = useRef<SVGGElement>(null);
  const chopsticksRef = useRef<SVGGElement>(null);
  const clothRef = useRef<SVGGElement>(null);
  const knotRef = useRef<SVGGElement>(null);
  const rimCells = rim / cellPx;
  const width = frame.columnCount + rimCells * 2;
  const height = frame.rowCount + rimCells * 2;
  const shorter = Math.min(width, height);
  const clothHeight = shorter * 0.3;
  const chopstickLength = shorter * 0.84;

  useLayoutEffect(() => {
    if (
      !closing ||
      typeof lidRef.current?.animate !== "function" ||
      prefersReducedMotion()
    ) {
      return;
    }
    const enter = { fill: "backwards", easing: MOTION_EASING.enter } as const;
    const animations = [
      // 右へずれた所から滑らせ、左の彩りを最後まで見せる。
      lidRef.current.animate(
        [
          { transform: "translate(9%, -2.5%) scale(1.03)", opacity: 0 },
          { opacity: 1, offset: 0.35 },
          { transform: "none", opacity: 1 },
        ],
        { duration: LID_CLOSE_MS, easing: MOTION_EASING.exit },
      ),
      chopsticksRef.current?.animate(
        [
          { transform: "translate(6%, -6%)", opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { ...enter, duration: 130, delay: LID_CLOSE_MS },
      ),
      clothRef.current?.animate(
        [{ clipPath: "inset(-10% 50%)" }, { clipPath: "inset(-10% 0%)" }],
        { ...enter, duration: 170, delay: LID_CLOSE_MS + 70 },
      ),
      knotRef.current?.animate(
        [
          { transform: "scale(0)" },
          { transform: "scale(1.14)", offset: 0.6 },
          { transform: "none" },
        ],
        { ...enter, duration: 220, delay: LID_CLOSE_MS + 190 },
      ),
    ];
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  }, [closing]);

  const pivot = "origin-center [transform-box:fill-box]";
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute overflow-visible"
      style={{
        left: x - rim,
        top: y - rim,
        width: width * cellPx,
        height: height * cellPx,
      }}
      viewBox={`0 0 ${width} ${height}`}
    >
      <pattern
        id={`${id}dots`}
        width={0.5}
        height={0.5}
        patternUnits="userSpaceOnUse"
      >
        <rect width={0.5} height={0.5} fill={colors.cloth} />
        <circle cx={0.125} cy={0.125} r={0.085} fill={colors.clothDot} />
        <circle cx={0.375} cy={0.375} r={0.085} fill={colors.clothDot} />
      </pattern>
      <clipPath id={`${id}lid`}>
        <rect
          x={0.2}
          y={0.2}
          width={width - 0.4}
          height={height - 0.4}
          rx={0.22}
        />
      </clipPath>
      <g ref={lidRef} className={pivot}>
        <rect
          x={0.1}
          y={0.15}
          width={width}
          height={height}
          rx={0.42}
          fill={colors.shadow}
        />
        <BoxRim x={0} y={0} width={width} height={height} />
        <g clipPath={`url(#${id}lid)`}>
          <path
            d={`M0 ${height * 0.62}L${width * 0.62} 0H${width * 0.86}L0 ${height * 0.86}Z`}
            fill={colors.lacquerLight}
            opacity={0.35}
          />
          <PlumBlossom
            x={width * 0.17}
            y={height * 0.16}
            size={shorter * 0.17}
          />
          <PlumBlossom
            x={width * 0.36}
            y={height * 0.1}
            size={shorter * 0.09}
          />
          <PlumBlossom
            x={width * 0.84}
            y={height * 0.85}
            size={shorter * 0.19}
          />
          <PlumBlossom x={width * 0.64} y={height * 0.9} size={shorter * 0.1} />
        </g>
      </g>
      <g ref={chopsticksRef} className={pivot}>
        <g transform={`translate(${width / 2} ${height / 2}) rotate(-52)`}>
          {[-0.17, 0.17].map((offset) => (
            <g key={offset} transform={`translate(0 ${offset})`}>
              <path
                d={`M${-chopstickLength / 2} -0.045L${chopstickLength / 2} -0.11V0.11L${-chopstickLength / 2} 0.045Z`}
                transform="translate(0.02 0.12)"
                fill="rgb(0 0 0 / 0.4)"
              />
              <path
                d={`M${-chopstickLength / 2} -0.045L${chopstickLength / 2} -0.11V0.11L${-chopstickLength / 2} 0.045Z`}
                fill="#cf4a31"
                stroke="#cf4a31"
                strokeWidth={0.04}
                strokeLinejoin="round"
              />
              <path
                d={`M${chopstickLength / 2 - 0.5} -0.1h0.14v0.2h-0.14Z`}
                fill={colors.gold}
              />
            </g>
          ))}
        </g>
      </g>
      <g ref={clothRef} className={pivot}>
        <rect
          x={0}
          y={(height - clothHeight) / 2 + 0.12}
          width={width}
          height={clothHeight}
          fill="rgb(0 0 0 / 0.35)"
        />
        <rect
          x={-0.05}
          y={(height - clothHeight) / 2}
          width={width + 0.1}
          height={clothHeight}
          rx={0.08}
          fill={`url(#${id}dots)`}
        />
        <path
          d={[-0.32, -0.08, 0.2, 0.36]
            .map(
              (ratio) =>
                `M0 ${format(height / 2 + clothHeight * ratio)}Q${format(width * 0.3)} ${format(height / 2 + clothHeight * ratio)} ${format(width / 2)} ${format(height / 2 + clothHeight * ratio * 0.3)}Q${format(width * 0.7)} ${format(height / 2 + clothHeight * ratio)} ${format(width)} ${format(height / 2 + clothHeight * ratio)}`,
            )
            .join("")}
          fill="none"
          stroke={colors.clothShade}
          strokeWidth={0.05}
        />
      </g>
      <g ref={knotRef} className={pivot}>
        <g
          transform={`translate(${width / 2} ${height / 2}) scale(${shorter * 0.2})`}
        >
          {[
            { key: "shadow", transform: "translate(0.05 0.09)" },
            { key: "cloth", transform: undefined },
          ].map(({ key, transform }) => (
            <path
              key={key}
              transform={transform}
              d="M0 0Q-0.5-0.75-1.25-0.72Q-1.42-0.2-1.1 0.22Q-0.55 0.3 0 0Q0.5 0.78 1.2 0.8Q1.45 0.25 1.12-0.16Q0.55-0.3 0 0Z"
              fill={key === "shadow" ? "rgb(0 0 0 / 0.35)" : `url(#${id}dots)`}
              stroke={key === "shadow" ? "none" : colors.clothShade}
              strokeWidth={0.05}
              strokeLinejoin="round"
            />
          ))}
          <path
            d="M-0.25-0.12Q-0.7-0.4-1.05-0.42M0.25 0.12Q0.7 0.42 1.02 0.48"
            fill="none"
            stroke={colors.clothShade}
            strokeWidth={0.06}
            strokeLinecap="round"
          />
          <rect
            x={-0.3}
            y={-0.34}
            width={0.6}
            height={0.68}
            rx={0.24}
            transform="rotate(-18)"
            fill={`url(#${id}dots)`}
            stroke={colors.clothShade}
            strokeWidth={0.06}
          />
        </g>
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
