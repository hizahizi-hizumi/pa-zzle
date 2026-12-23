import {
  memo,
  use,
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";

import {
  listPackingPuzzleOpenCells,
  type PackingPuzzleFrame,
} from "@/games/packing-puzzle/puzzle/board";
import {
  type PackingPuzzleCell,
  type PackingPuzzleShape,
  rotatePackingPuzzleShape,
} from "@/games/packing-puzzle/puzzle/shape";
import { createStraightOutlinePath } from "@/games/packing-puzzle/ui/board/cell-outline";
import { PrototypeBoardIdContext } from "@/games/packing-puzzle/ui/world-prototype/board-id-context";
import type {
  PrototypeWorld,
  WorldCoverProps,
  WorldFrameProps,
  WorldPieceProps,
  WorldTrayProps,
} from "@/games/packing-puzzle/ui/world-prototype/world";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

/* 長さは、断りがなければ1マスを 1 とする。 */

const PAPER = "#f6f1e6";
const PRINT_PAPER = "#fbf7ee";
const INK = "#1f2b40";
const VERMILION = "#c5402a";
const SHADOW = "rgb(38 34 40 / 0.26)";
const LIFTED_SHADOW = "rgb(38 34 40 / 0.2)";
const FOCUS = "#1d62d6";

const steel = {
  light: "#a9b4bd",
  face: "#7f8c97",
  shade: "#5d6974",
  dark: "#434d57",
};
const stone = { light: "#eceeea", dark: "#e0e3df", line: "#c3c8c4" };
const drawer = { rim: "#33435a", light: "#5a6c86", floor: "#e6dfcf" };

/** `relief` は凸に彫った模様の上の面、`cut` は模様の落とす影と、版の右下の縁。 */
type Metal = {
  glint: string;
  face: string;
  deep: string;
  relief: string;
  cut: string;
};

const brass: Metal = {
  glint: "#fbeab0",
  face: "#d9ae4c",
  deep: "#c4963a",
  relief: "#f0d280",
  cut: "#8a6420",
};
const lead: Metal = {
  glint: "#f1f4f6",
  face: "#a7b0b9",
  deep: "#929ca7",
  relief: "#ccd3d9",
  cut: "#626d79",
};
const copper: Metal = {
  glint: "#ffd3b8",
  face: "#c0704a",
  deep: "#a95d3a",
  relief: "#e8a883",
  cut: "#75341a",
};
const blackSteel: Metal = {
  glint: "#aab4c0",
  face: "#474e59",
  deep: "#3a404a",
  relief: "#788391",
  cut: "#1d2127",
};
const patina: Metal = {
  glint: "#dcebdd",
  face: "#7d9b86",
  deep: "#6b8975",
  relief: "#a9c3ae",
  cut: "#40594a",
};

/* ---- 飾りの模様 ---- */

type Point = readonly [x: number, y: number];

/** `width` があれば線、無ければ塗り。 */
type OrnamentPart = { d: string; width?: number };
type Ornament = (shape: PackingPuzzleShape) => OrnamentPart[];

function fix(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function at([x, y]: Point): string {
  return `${fix(x)} ${fix(y)}`;
}

function perCell(
  { cells }: PackingPuzzleShape,
  draw: (x: number, y: number) => string,
): string {
  return cells.map(({ row, column }) => draw(column, row)).join("");
}

/** 辺を分け合う2マスの、中心と向き。 */
function listLinks({ cells }: PackingPuzzleShape) {
  const occupied = new Set(cells.map(({ row, column }) => `${row},${column}`));
  return cells.flatMap(({ row, column }) => {
    const from: Point = [column + 0.5, row + 0.5];
    return [
      ...(occupied.has(`${row},${column + 1}`)
        ? [{ from, along: [1, 0] as Point, across: [0, 1] as Point }]
        : []),
      ...(occupied.has(`${row + 1},${column}`)
        ? [{ from, along: [0, 1] as Point, across: [-1, 0] as Point }]
        : []),
    ];
  });
}

function disc(x: number, y: number, radius: number): string {
  const r = fix(radius);
  return `M${at([x - radius, y])}a${r} ${r} 0 1 0 ${fix(radius * 2)} 0a${r} ${r} 0 1 0 ${fix(-radius * 2)} 0Z`;
}

function diamond(x: number, y: number, radius: number): string {
  return `M${at([x, y - radius])}L${at([x + radius, y])}L${at([x, y + radius])}L${at([x - radius, y])}Z`;
}

/** 根元から先へ向かう、両端のとがった葉。 */
function leaf([x, y]: Point, [dx, dy]: Point, width: number): string {
  const length = Math.hypot(dx, dy);
  const side: Point = [(-dy / length) * width, (dx / length) * width];
  const middle: Point = [x + dx * 0.55, y + dy * 0.55];
  return `M${at([x, y])}Q${at([middle[0] + side[0], middle[1] + side[1]])} ${at([x + dx, y + dy])}Q${at([middle[0] - side[0], middle[1] - side[1]])} ${at([x, y])}Z`;
}

function star(x: number, y: number, outer: number, inner: number): string {
  const points = Array.from({ length: 16 }, (_, index) => {
    const angle = (index * Math.PI) / 8;
    const radius = index % 2 === 0 ? outer : inner;
    return at([x + Math.sin(angle) * radius, y - Math.cos(angle) * radius]);
  });
  return `M${points.join("L")}Z`;
}

/** 90度・180度回しても元と重なる模様にし、形の向きが一周したときに絵が跳ばないようにする。 */
const drawDaisies: Ornament = (shape) => [
  {
    d: perCell(shape, (x, y) =>
      Array.from({ length: 8 }, (_, index) => {
        const angle = (index * Math.PI) / 4;
        const direction: Point = [Math.sin(angle), -Math.cos(angle)];
        return leaf(
          [x + 0.5 + direction[0] * 0.12, y + 0.5 + direction[1] * 0.12],
          [direction[0] * 0.24, direction[1] * 0.24],
          0.13,
        );
      }).join(""),
    ),
  },
  { d: perCell(shape, (x, y) => disc(x + 0.5, y + 0.5, 0.085)) },
];

const drawLattice: Ornament = (shape) => [
  {
    d: perCell(
      shape,
      (x, y) =>
        `M${x} ${y}l1 1M${x + 1} ${y}l-1 1M${x} ${y + 0.5}l.5 -.5l.5 .5l-.5 .5Z`,
    ),
    width: 0.055,
  },
  { d: perCell(shape, (x, y) => diamond(x + 0.5, y + 0.5, 0.12)) },
];

const drawVine: Ornament = (shape) => {
  const links = listLinks(shape);
  return [
    {
      d: links
        .map(({ from: [x, y], along, across }) => {
          const bend = (forward: number, side: number) =>
            at([
              x + along[0] * forward + across[0] * side,
              y + along[1] * forward + across[1] * side,
            ]);
          return `M${bend(0, 0)}C${bend(0.35, 0.24)} ${bend(0.65, -0.24)} ${bend(1, 0)}`;
        })
        .join(""),
      width: 0.065,
    },
    {
      d: links
        .map(({ from: [x, y], along, across }) => {
          const middle: Point = [x + along[0] / 2, y + along[1] / 2];
          const tip: Point = [
            (along[0] + across[0]) * 0.27,
            (along[1] + across[1]) * 0.27,
          ];
          return (
            leaf(middle, tip, 0.17) + leaf(middle, [-tip[0], -tip[1]], 0.17)
          );
        })
        .join(""),
    },
    { d: perCell(shape, (x, y) => disc(x + 0.5, y + 0.5, 0.12)) },
  ];
};

const drawDots: Ornament = (shape) => [
  {
    d: perCell(
      shape,
      (x, y) =>
        disc(x + 0.5, y + 0.5, 0.115) +
        disc(x + 0.25, y + 0.25, 0.065) +
        disc(x + 0.75, y + 0.25, 0.065) +
        disc(x + 0.25, y + 0.75, 0.065) +
        disc(x + 0.75, y + 0.75, 0.065),
    ),
  },
];

const drawRules: Ornament = (shape) => [
  { d: createStraightOutlinePath(shape.cells, 0.23), width: 0.05 },
  { d: createStraightOutlinePath(shape.cells, 0.32), width: 0.03 },
  { d: perCell(shape, (x, y) => diamond(x + 0.5, y + 0.5, 0.115)) },
];

const drawWaves: Ornament = (shape) => [
  {
    d: perCell(shape, (x, y) =>
      [1 / 6, 1 / 2, 5 / 6]
        .map((line) => `M${at([x, y + line])}q.25 -.22 .5 0q.25 .22 .5 0`)
        .join(""),
    ),
    width: 0.075,
  },
];

const drawStars: Ornament = (shape) => [
  { d: perCell(shape, (x, y) => star(x + 0.5, y + 0.5, 0.33, 0.15)) },
  {
    d: listLinks(shape)
      .map(({ from: [x, y], along }) =>
        diamond(x + along[0] / 2, y + along[1] / 2, 0.08),
      )
      .join(""),
  },
];

const drawRings: Ornament = (shape) => [
  { d: perCell(shape, (x, y) => disc(x + 0.5, y + 0.5, 0.29)), width: 0.065 },
  { d: perCell(shape, (x, y) => disc(x + 0.5, y + 0.5, 0.12)) },
  {
    d: listLinks(shape)
      .map(({ from: [x, y], along }) =>
        disc(x + along[0] / 2, y + along[1] / 2, 0.21),
      )
      .join(""),
    width: 0.05,
  },
];

const drawSevenTreasures: Ornament = (shape) => [
  {
    d: perCell(shape, (x, y) =>
      (
        [
          [1, 0],
          [0, 1],
          [-1, 0],
          [0, -1],
        ] as const
      )
        .map(
          ([dx, dy]) =>
            `M${at([x + 0.5, y + 0.5])}q${at([dx * 0.25 - dy * 0.2, dy * 0.25 + dx * 0.2])} ${at([dx * 0.5 - dy * 0.2, dy * 0.5 + dx * 0.2])}M${at([x + 0.5, y + 0.5])}q${at([dx * 0.25 + dy * 0.2, dy * 0.25 - dx * 0.2])} ${at([dx * 0.5 + dy * 0.2, dy * 0.5 - dx * 0.2])}`,
        )
        .join(""),
    ),
    width: 0.06,
  },
  {
    d: listLinks(shape)
      .map(({ from: [x, y], along }) =>
        diamond(x + along[0] / 2, y + along[1] / 2, 0.1),
      )
      .join(""),
  },
];

const drawBasket: Ornament = (shape) => [
  {
    d: perCell(shape, (x, y) =>
      [0.14, 0.36]
        .map(
          (line) =>
            `M${at([x + 0.06, y + line])}h.38M${at([x + 0.56, y + 0.5 + line])}h.38M${at([x + 0.5 + line, y + 0.06])}v.38M${at([x + line, y + 0.56])}v.38`,
        )
        .join(""),
    ),
    width: 0.105,
  },
];

const drawStripes: Ornament = (shape) => [
  {
    d: perCell(
      shape,
      (x, y) =>
        `M${x} ${y + 0.5}l.5 -.5M${x} ${y + 1}l1 -1M${x + 0.5} ${y + 1}l.5 -.5`,
    ),
    width: 0.12,
  },
];

const drawChecks: Ornament = (shape) => [
  {
    d: perCell(shape, (x, y) => `M${x} ${y}h.5v1h.5v-.5h-1Z`),
  },
];

/** 同じ金属は5つおきに来る。1問の10個では、同じ金属の2個を模様で見分ける。 */
const plates: readonly { metal: Metal; ornament: Ornament }[] = [
  { metal: brass, ornament: drawDaisies },
  { metal: lead, ornament: drawLattice },
  { metal: copper, ornament: drawVine },
  { metal: blackSteel, ornament: drawDots },
  { metal: patina, ornament: drawRules },
  { metal: brass, ornament: drawWaves },
  { metal: lead, ornament: drawStars },
  { metal: copper, ornament: drawRings },
  { metal: blackSteel, ornament: drawSevenTreasures },
  { metal: patina, ornament: drawBasket },
  { metal: brass, ornament: drawStripes },
  { metal: lead, ornament: drawChecks },
];

function getPlate(variant: number) {
  return plates[variant % plates.length]!;
}

/** 始めの向きで描いた模様を、今の向きへ回す。 */
function getTurnTransform(
  { rowCount, columnCount }: PackingPuzzleShape,
  rotation: number,
): string | undefined {
  switch (rotation % 4) {
    case 1:
      return `translate(${columnCount} 0) rotate(90)`;
    case 2:
      return `translate(${columnCount} ${rowCount}) rotate(180)`;
    case 3:
      return `translate(0 ${rowCount}) rotate(270)`;
    default:
      return undefined;
  }
}

function createOrnament(
  shape: PackingPuzzleShape,
  rotation: number,
  variant: number,
) {
  return {
    parts: getPlate(variant).ornament(
      rotatePackingPuzzleShape(shape, (4 - (rotation % 4)) % 4),
    ),
    transform: getTurnTransform(shape, rotation),
  };
}

function OrnamentPaths({
  parts,
  color,
}: {
  parts: readonly OrnamentPart[];
  color: string;
}) {
  return parts.map(({ d, width }) => (
    <path
      key={d}
      d={d}
      fill={width === undefined ? color : "none"}
      stroke={width === undefined ? undefined : color}
      strokeWidth={width}
    />
  ));
}

/** 角だけをわずかに丸めた、版の外周。 */
function PlateOutline({
  cells,
  inset,
  radius = 0.05,
  color,
  className,
}: {
  cells: readonly PackingPuzzleCell[];
  inset: number;
  radius?: number;
  color: string;
  className?: string;
}) {
  return (
    <path
      d={createStraightOutlinePath(cells, inset + radius)}
      fillRule="evenodd"
      fill={color}
      stroke={color}
      strokeWidth={radius * 2}
      strokeLinejoin="round"
      className={className}
    />
  );
}

/* ---- 刷り上がりの割り付け ---- */

/** 枠のどこに何が組まれたか。完成の場面は、これを1枚の絵に刷る。 */
type ComposedPlate = {
  variant: number;
  shape: PackingPuzzleShape;
  rotation: number;
  row: number;
  column: number;
};

/** `solid` は、地をインキで塗り、模様を紙の白で抜く。 */
type Printing = { ink: string; solid: boolean };

const printings: readonly Printing[] = [
  { ink: INK, solid: true },
  { ink: VERMILION, solid: false },
  { ink: INK, solid: false },
  { ink: VERMILION, solid: true },
];

type PrintedPlate = ComposedPlate & { printing: Printing };
type Forme = { rowCount: number; plates: readonly PrintedPlate[] };

const emptyForme: Forme = { rowCount: 1, plates: [] };
type FormeStore = {
  composedPlates: Map<number, ComposedPlate>;
  listeners: Set<() => void>;
  frame: WorldFrameProps | null;
  forme: Forme;
};

/** 遊び方では盤面が並ぶので、組んだピースの記録を盤面ごとに分ける。 */
const formeStores = new Map<string, FormeStore>();

function getFormeStore(boardId: string): FormeStore {
  const existing = formeStores.get(boardId);
  if (existing) {
    return existing;
  }
  const store: FormeStore = {
    composedPlates: new Map(),
    listeners: new Set(),
    frame: null,
    forme: emptyForme,
  };
  formeStores.set(boardId, store);
  return store;
}

function touches(first: ComposedPlate, second: ComposedPlate): boolean {
  return first.shape.cells.some((a) =>
    second.shape.cells.some(
      (b) =>
        Math.abs(first.row + a.row - second.row - b.row) +
          Math.abs(first.column + a.column - second.column - b.column) ===
        1,
    ),
  );
}

/** 隣どうしの刷り方が、なるべく重ならないように割り当てる。 */
function assignPrintings(composed: readonly ComposedPlate[]): PrintedPlate[] {
  const printed: PrintedPlate[] = [];
  for (const plate of composed) {
    const neighbors = printed.filter((other) => touches(plate, other));
    const scores = printings.map(
      (printing) =>
        neighbors.filter((other) => other.printing === printing).length * 100 +
        neighbors.filter(({ printing: { solid } }) => solid === printing.solid)
          .length *
          4 +
        printed.filter((other) => other.printing === printing).length * 3,
    );
    const printing = printings[scores.indexOf(Math.min(...scores))]!;
    printed.push({ ...plate, printing });
  }
  return printed;
}

function updateForme(store: FormeStore) {
  store.forme =
    store.composedPlates.size === 0
      ? emptyForme
      : {
          rowCount: store.frame?.frame.rowCount ?? 1,
          plates: assignPrintings(
            [...store.composedPlates.values()].toSorted(
              (first, second) =>
                first.row - second.row || first.column - second.column,
            ),
          ),
        };
  for (const listener of store.listeners) {
    listener();
  }
}

function useFormeStore(): FormeStore {
  return getFormeStore(use(PrototypeBoardIdContext));
}

function useForme(): Forme {
  const store = useFormeStore();
  const subscribe = useCallback(
    (listener: () => void) => {
      store.listeners.add(listener);
      return () => store.listeners.delete(listener);
    },
    [store],
  );
  return useSyncExternalStore(subscribe, () => store.forme);
}

/* ---- ピース ---- */

/** 最後の1個が収まってから、インキを乗せ始める。 */
const INKING_DELAY_MS = 230;
const INKING_MS = 340;

function InkFilm({
  plate: { shape, row, printing },
  rowCount,
  children,
}: {
  plate: PrintedPlate;
  rowCount: number;
  children: React.ReactNode;
}) {
  const filmRef = useRef<SVGSVGElement>(null);
  const start = row / rowCount;
  const span = shape.rowCount / rowCount;
  useLayoutEffect(() => {
    const film = filmRef.current;
    if (typeof film?.animate !== "function" || prefersReducedMotion()) {
      return;
    }
    // 版ごとに遅らせて、1本のローラーが上から下へ通ったように見せる。
    const animation = film.animate(
      [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }],
      {
        delay: INKING_DELAY_MS + start * INKING_MS,
        duration: span * INKING_MS,
        fill: "backwards",
      },
    );
    return () => animation.cancel();
  }, [start, span]);
  return (
    <svg
      ref={filmRef}
      aria-hidden="true"
      className="absolute inset-0 size-full"
      viewBox={`0 0 ${shape.columnCount} ${shape.rowCount}`}
    >
      <PlateOutline cells={shape.cells} inset={0.03} color={printing.ink} />
      {children}
    </svg>
  );
}

function PieceArt({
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
  const rootRef = useRef<HTMLSpanElement>(null);
  const { cells, rowCount, columnCount } = shape;
  const { metal } = getPlate(variant);
  const { parts, transform } = useMemo(
    () => createOrnament(shape, rotation, variant),
    [shape, rotation, variant],
  );
  const store = useFormeStore();
  const { rowCount: formeRowCount, plates: printedPlates } = useForme();
  const printed = cleared
    ? printedPlates.find((plate) => plate.variant === variant)
    : undefined;

  useLayoutEffect(() => {
    const button = rootRef.current?.closest("button");
    const { frame, composedPlates } = store;
    if (!cleared || !button || frame === null) {
      return;
    }
    composedPlates.set(variant, {
      variant,
      shape,
      rotation,
      row: Math.round((button.offsetTop - frame.y) / frame.cellPx),
      column: Math.round((button.offsetLeft - frame.x) / frame.cellPx),
    });
    updateForme(store);
    return () => {
      composedPlates.delete(variant);
      updateForme(store);
    };
  }, [store, cleared, shape, rotation, variant]);

  const clipId = `${id}-face`;
  const faceId = `${id}-metal`;
  const glintId = `${id}-glint`;
  const reach = Math.max(rowCount, columnCount);
  function renderRelief(color: string, offset?: string) {
    return (
      <g transform={offset}>
        <g transform={transform}>
          <OrnamentPaths parts={parts} color={color} />
        </g>
      </g>
    );
  }
  return (
    <span
      ref={rootRef}
      className="pointer-events-none relative block"
      style={{ width: columnCount * cellPx, height: rowCount * cellPx }}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 size-full overflow-visible"
        viewBox={`0 0 ${columnCount} ${rowCount}`}
      >
        <defs>
          <clipPath id={clipId}>
            <path d={createStraightOutlinePath(cells, 0.16)} />
          </clipPath>
          <linearGradient
            id={faceId}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2={reach * 0.7}
            y2={reach}
          >
            <stop offset="0" stopColor={metal.face} />
            <stop offset="1" stopColor={metal.deep} />
          </linearGradient>
          <linearGradient
            id={glintId}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="1.5"
            y2="1.1"
            spreadMethod="repeat"
          >
            <stop offset="0.12" stopColor={metal.glint} stopOpacity="0" />
            <stop offset="0.3" stopColor={metal.glint} stopOpacity="0.46" />
            <stop offset="0.42" stopColor={metal.glint} stopOpacity="0.46" />
            <stop offset="0.5" stopColor={metal.glint} stopOpacity="0" />
            <stop offset="0.58" stopColor={metal.glint} stopOpacity="0.26" />
            <stop offset="0.66" stopColor={metal.glint} stopOpacity="0" />
          </linearGradient>
        </defs>
        <g
          className="transition-transform duration-150 motion-reduce:transition-none"
          style={{
            transform: lifted
              ? "translate(0.15px, 0.23px)"
              : placed
                ? "translate(0px, 0px)"
                : "translate(0.06px, 0.085px)",
          }}
        >
          <PlateOutline
            cells={cells}
            inset={0.02}
            color={lifted ? LIFTED_SHADOW : SHADOW}
          />
        </g>
        <path
          d={createStraightOutlinePath(cells, 0)}
          className="hidden group-focus-visible/cookie:inline"
          fill="none"
          stroke={FOCUS}
          strokeWidth={0.2}
          strokeLinejoin="round"
        />
        <PlateOutline
          cells={cells}
          inset={0.015}
          color={metal.cut}
          className={pressableByShape ? "pointer-events-auto" : undefined}
        />
        <g transform="translate(-0.012 -0.014)">
          <PlateOutline cells={cells} inset={0.035} color={metal.glint} />
        </g>
        <PlateOutline cells={cells} inset={0.058} color={`url(#${faceId})`} />
        <g
          className="transition-opacity delay-100 duration-300 motion-reduce:transition-none"
          style={{ opacity: placed ? 0 : 1 }}
        >
          <PlateOutline
            cells={cells}
            inset={0.058}
            color={`url(#${glintId})`}
          />
        </g>
        <g clipPath={`url(#${clipId})`}>
          {renderRelief(metal.cut, "translate(0.022 0.03)")}
          {renderRelief(metal.relief)}
        </g>
      </svg>
      {printed !== undefined && (
        <InkFilm plate={printed} rowCount={formeRowCount}>
          <g clipPath={`url(#${clipId})`} opacity={0.5}>
            {renderRelief(PRINT_PAPER)}
          </g>
        </InkFilm>
      )}
    </span>
  );
}

/* ---- 版枠 ---- */

const quatrefoil = [
  disc(0, -0.125, 0.105),
  disc(0.125, 0, 0.105),
  disc(0, 0.125, 0.105),
  disc(-0.125, 0, 0.105),
].join("");

/** 先に組んである丸い飾りの活字の面。版の上でも、刷り上がりでも同じ絵にする。 */
function RoundTypeFace({ ring, flower }: { ring: string; flower: string }) {
  return (
    <>
      <circle r={0.33} fill="none" stroke={ring} strokeWidth={0.055} />
      <path d={quatrefoil} fill={flower} />
    </>
  );
}

function listFilledCells({
  columnCount,
  openCells,
}: PackingPuzzleFrame): PackingPuzzleCell[] {
  return openCells.flatMap((open, index) =>
    open
      ? []
      : [{ row: Math.floor(index / columnCount), column: index % columnCount }],
  );
}

/** 縁に埋めた締め具。2枚のくさびを、鍵で寄せて締める。 */
function RimQuoin({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <rect
        x={-0.62}
        y={-0.085}
        width={1.24}
        height={0.17}
        rx={0.03}
        fill={steel.dark}
      />
      <path d="M-.59 -.06h1.12l-1.12 .1Z" fill={steel.light} />
      <path d="M.59 .06h-1.12l1.12 -.1Z" fill={steel.face} />
    </g>
  );
}

function FrameArt(props: WorldFrameProps) {
  const { frame, x, y, cellPx, rim } = props;
  const id = useId();
  const store = useFormeStore();
  useLayoutEffect(() => {
    store.frame = props;
  });
  const { rowCount, columnCount } = frame;
  const rimCells = rim / cellPx;
  const width = columnCount + rimCells * 2;
  const height = rowCount + rimCells * 2;
  const filledCells = listFilledCells(frame);
  const gridLines = listPackingPuzzleOpenCells(frame)
    .map(({ row, column }) => `M${column} ${row}h1v1h-1Z`)
    .join("");
  const bolts = [
    [-rimCells / 2, -rimCells / 2],
    [columnCount + rimCells / 2, -rimCells / 2],
    [-rimCells / 2, rowCount + rimCells / 2],
    [columnCount + rimCells / 2, rowCount + rimCells / 2],
  ] as const;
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
      viewBox={`${-rimCells} ${-rimCells} ${width} ${height}`}
    >
      <defs>
        <linearGradient id={`${id}-stone`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={stone.light} />
          <stop offset="1" stopColor={stone.dark} />
        </linearGradient>
      </defs>
      <rect
        x={-rimCells + 0.08}
        y={-rimCells + 0.11}
        width={width}
        height={height}
        rx={0.14}
        fill={SHADOW}
      />
      <rect
        x={-rimCells}
        y={-rimCells}
        width={width}
        height={height}
        rx={0.14}
        fill={steel.dark}
      />
      <rect
        x={-rimCells + 0.015}
        y={-rimCells + 0.015}
        width={width - 0.055}
        height={height - 0.055}
        rx={0.125}
        fill={steel.light}
      />
      <rect
        x={-rimCells + 0.045}
        y={-rimCells + 0.045}
        width={width - 0.085}
        height={height - 0.085}
        rx={0.1}
        fill={steel.face}
      />
      <rect
        x={-0.035}
        y={-0.035}
        width={columnCount + 0.07}
        height={rowCount + 0.07}
        fill={steel.dark}
      />
      <rect width={columnCount} height={rowCount} fill={`url(#${id}-stone)`} />
      <path d={gridLines} fill="none" stroke={stone.line} strokeWidth={0.03} />
      <path
        d={`M0 0H${columnCount}V.07H.055V${rowCount}H0Z`}
        fill="rgb(40 48 56 / 0.2)"
      />
      <RimQuoin
        transform={`translate(${columnCount / 2} ${rowCount + rimCells / 2})`}
      />
      <RimQuoin
        transform={`translate(${columnCount + rimCells / 2} ${rowCount / 2}) rotate(90)`}
      />
      {bolts.map(([boltX, boltY]) => (
        <g key={`${boltX},${boltY}`} transform={`translate(${boltX} ${boltY})`}>
          <circle r={0.075} fill={steel.dark} />
          <circle cx={-0.008} cy={-0.01} r={0.058} fill={steel.light} />
          <path
            d="M-.035 .035L.035 -.035"
            stroke={steel.dark}
            strokeWidth={0.022}
          />
        </g>
      ))}
      {filledCells.length > 0 && (
        <>
          <PlateOutline
            cells={filledCells}
            inset={0}
            radius={0.03}
            color={steel.shade}
          />
          <PlateOutline
            cells={filledCells}
            inset={0.035}
            radius={0.03}
            color={steel.face}
          />
        </>
      )}
      {filledCells.map(({ row, column }) => (
        <g
          key={`${row},${column}`}
          transform={`translate(${column + 0.5} ${row + 0.5})`}
        >
          <circle r={0.4} fill={steel.shade} />
          <circle cx={-0.012} cy={-0.016} r={0.375} fill={steel.face} />
          <g transform="translate(0.018 0.026)">
            <RoundTypeFace ring={steel.dark} flower={steel.dark} />
          </g>
          <RoundTypeFace ring={steel.light} flower={steel.light} />
        </g>
      ))}
    </svg>
  );
}

/* ---- 活字の引き出しと、地 ---- */

/** 縁を塗った浅い引き出し。底に、刷り損じの紙を敷いてある。 */
function TrayArt({ x, y, width, height }: WorldTrayProps) {
  const id = useId();
  const corner = "M0 0H20L0 20Z";
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute overflow-visible"
      style={{ left: x, top: y, width, height }}
      viewBox={`0 0 ${width} ${height}`}
    >
      <rect x={3} y={4} width={width} height={height} rx={5} fill={SHADOW} />
      <rect width={width} height={height} rx={5} fill={drawer.rim} />
      <rect
        x={1}
        y={1}
        width={width - 2}
        height={height - 2}
        rx={4}
        fill="none"
        stroke={drawer.light}
        strokeWidth={1}
      />
      <clipPath id={id}>
        <rect width={width} height={height} rx={5} />
      </clipPath>
      <g clipPath={`url(#${id})`} fill={brass.face}>
        <path d={corner} />
        <path d={corner} transform={`translate(${width} 0) scale(-1 1)`} />
        <path d={corner} transform={`translate(0 ${height}) scale(1 -1)`} />
        <path
          d={corner}
          transform={`translate(${width} ${height}) scale(-1 -1)`}
        />
      </g>
      <rect
        x={6}
        y={6}
        width={width - 12}
        height={height - 12}
        rx={2}
        fill={drawer.floor}
      />
      <path
        d={`M6 6H${width - 6}V10H9V${height - 6}H6Z`}
        fill="rgb(40 34 30 / 0.16)"
      />
    </svg>
  );
}

/** 刷り上がりの紙。ページを囲む子持ち罫を、左右と下の端にだけ淡く刷る。 */
function GroundArt() {
  return (
    <div
      className="relative size-full overflow-hidden"
      style={{ backgroundColor: PAPER }}
    >
      <div
        className="absolute inset-x-1 top-0 bottom-1 border-t-0 border-2 opacity-25"
        style={{ borderColor: INK }}
      />
      <div
        className="absolute inset-x-2 top-0 bottom-2 border-t-0 border opacity-45"
        style={{ borderColor: VERMILION }}
      />
    </div>
  );
}

/* ---- 完成 ---- */

const PRINTING_MS = 300;
const SHEET_LIFT_MS = 260;
const ROLLER_CELLS = 0.62;
const SHEET_SHADOW = "3px 5px 7px rgb(38 34 40 / 0.24)";

function PrintedPlateArt({ plate }: { plate: PrintedPlate }) {
  const id = useId();
  const { shape, rotation, variant, row, column, printing } = plate;
  const { parts, transform } = createOrnament(shape, rotation, variant);
  const { ink, solid } = printing;
  return (
    <g transform={`translate(${column} ${row})`}>
      <clipPath id={id}>
        <path d={createStraightOutlinePath(shape.cells, 0.16)} />
      </clipPath>
      <PlateOutline cells={shape.cells} inset={0.035} color={ink} />
      {!solid && (
        <PlateOutline
          cells={shape.cells}
          inset={0.085}
          radius={0.02}
          color={PRINT_PAPER}
        />
      )}
      <g clipPath={`url(#${id})`}>
        <g transform={transform}>
          <OrnamentPaths parts={parts} color={solid ? PRINT_PAPER : ink} />
        </g>
      </g>
    </g>
  );
}

function CoverArt({ frame, x, y, cellPx, rim, closing }: WorldCoverProps) {
  const { plates: printedPlates } = useForme();
  const sheetRef = useRef<HTMLDivElement>(null);
  const printWindowRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const rollerRef = useRef<HTMLDivElement>(null);
  const { rowCount, columnCount } = frame;
  const rimCells = rim / cellPx;
  const width = columnCount * cellPx + rim * 2;
  const height = rowCount * cellPx + rim * 2;
  const rollerPx = ROLLER_CELLS * cellPx;

  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    const printWindow = printWindowRef.current;
    const print = printRef.current;
    const roller = rollerRef.current;
    if (
      !closing ||
      typeof sheet?.animate !== "function" ||
      !printWindow ||
      !print ||
      !roller ||
      prefersReducedMotion()
    ) {
      return;
    }
    // 下へ通ったローラーが上へ戻りながら、通った所から紙に刷り上がる。
    // 絵と、絵をのぞかせる窓を逆向きに動かす。切り抜きの形を動かすと、ローラーから遅れる。
    const animations = [
      print.animate(
        [
          { transform: `translateY(${-height}px)` },
          { transform: `translateY(${rollerPx / 2}px)` },
        ],
        { duration: PRINTING_MS, easing: "linear" },
      ),
      printWindow.animate(
        [
          { transform: `translateY(${height}px)` },
          { transform: `translateY(${-rollerPx / 2}px)` },
        ],
        { duration: PRINTING_MS, easing: "linear" },
      ),
      roller.animate(
        [
          { transform: `translateY(${height - rollerPx / 2}px)`, opacity: 1 },
          { transform: `translateY(${-rollerPx}px)`, opacity: 1 },
        ],
        { duration: PRINTING_MS, easing: "linear" },
      ),
      sheet.animate(
        [
          { transform: "none", boxShadow: "0 0 0 transparent" },
          { transform: "scale(1.01)", boxShadow: SHEET_SHADOW },
        ],
        {
          duration: SHEET_LIFT_MS,
          delay: PRINTING_MS,
          easing: MOTION_EASING.standard,
          fill: "backwards",
        },
      ),
    ];
    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [closing, height, rollerPx]);

  const filledCells = listFilledCells(frame);
  return (
    <div
      ref={sheetRef}
      aria-hidden="true"
      className="pointer-events-none absolute"
      style={{
        left: x - rim,
        top: y - rim,
        width,
        height,
        transform: "scale(1.01)",
        boxShadow: SHEET_SHADOW,
      }}
    >
      <div
        ref={printWindowRef}
        className="absolute inset-x-0 top-0 overflow-hidden"
        style={{ height: height + rollerPx }}
      >
        <div
          ref={printRef}
          className="absolute inset-x-0 top-0"
          style={{ height }}
        >
          <svg
            aria-hidden="true"
            className="absolute inset-0 size-full overflow-visible"
            viewBox={`${-rimCells} ${-rimCells} ${columnCount + rimCells * 2} ${rowCount + rimCells * 2}`}
          >
            <rect
              x={-rimCells}
              y={-rimCells}
              width={columnCount + rimCells * 2}
              height={rowCount + rimCells * 2}
              fill={PRINT_PAPER}
            />
            <rect
              x={-0.13}
              y={-0.13}
              width={columnCount + 0.26}
              height={rowCount + 0.26}
              fill="none"
              stroke={INK}
              strokeWidth={0.07}
            />
            <rect
              x={-0.045}
              y={-0.045}
              width={columnCount + 0.09}
              height={rowCount + 0.09}
              fill="none"
              stroke={VERMILION}
              strokeWidth={0.025}
            />
            {filledCells.map(({ row, column }) => (
              <g
                key={`${row},${column}`}
                transform={`translate(${column + 0.5} ${row + 0.5})`}
              >
                <RoundTypeFace ring={INK} flower={VERMILION} />
              </g>
            ))}
            {printedPlates.map((plate) => (
              <PrintedPlateArt key={plate.variant} plate={plate} />
            ))}
          </svg>
        </div>
      </div>
      <div className="absolute inset-0 overflow-hidden">
        <div
          ref={rollerRef}
          className="absolute inset-x-0 top-0 opacity-0"
          style={{
            height: rollerPx,
            background: `linear-gradient(180deg, ${steel.dark}, ${INK} 18%, #4a5b7a 38%, ${INK} 62%, #0f1624)`,
          }}
        />
      </div>
    </div>
  );
}

export const world: PrototypeWorld = {
  Ground: memo(GroundArt),
  Frame: memo(FrameArt),
  Tray: memo(TrayArt),
  Piece: memo(PieceArt),
  Cover: memo(CoverArt),
};
