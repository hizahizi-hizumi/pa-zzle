import { type CSSProperties, memo, useMemo } from "react";

import type {
  TrialCell,
  TrialFigureProps,
  TrialPieceProps,
  TrialWorld,
} from "@/games/number-snake/ui/world-trial/trial-world";

// 光は左上から。石は1つずつ、左上の角が光り、右下が沈む。胴の丸みは石の色の濃淡で出す。

type Point = readonly [x: number, y: number];

const CLEAR_MS = 2150;
const RUN_START_MS = 100;
const RUN_MS = 1200;
const RUN_END_MS = RUN_START_MS + RUN_MS;

const BODY = 32;
const GAP = 1.7;
const DARK = "#14262d";
const RING = "#6a35a8";

/** 石の色。明るい順に5段。 */
const stones = {
  aged: ["#4b7f8a", "#386a78", "#2b5967", "#224a58", "#1a3b49"],
  fresh: ["#b4f1e6", "#8fe5da", "#6fd8ce", "#52c6c0", "#38adad"],
  agedRed: ["#d85a4e", "#c6443f", "#b23335", "#9a262b", "#7f1d23"],
  freshRed: ["#ffd3c6", "#ffb9a8", "#fb9f8c", "#f08672", "#dd6a59"],
  lapis: ["#4c8fd0", "#3478bd", "#2563a6", "#1c508c", "#164074"],
  bright: ["#d3fff5", "#a5f5e8", "#7deadd", "#57d9d0", "#39c2be"],
} as const;
type Stone = keyof typeof stones;

const golds = ["#ffe9a6", "#ecc365", "#c99a3d"];
const agedGolds = ["#dcc283", "#bf9f58", "#997a3d"];

/** 行・列・並びの順から決まる、0以上1未満のばらつき。 */
function scatter(a: number, b: number, c = 0): number {
  return (
    Math.abs(
      Math.sin(a * 12.9898 + b * 78.233 + c * 37.719 + 1.7) * 43758.5453,
    ) % 1
  );
}

const unit = ([x, y]: Point): Point => {
  const length = Math.hypot(x, y) || 1;
  return [x / length, y / length];
};
const opposite = ([x, y]: Point): Point => [-x, -y];
const mix = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
const move = (p: Point, along: Point, length: number): Point => [
  p[0] + along[0] * length,
  p[1] + along[1] * length,
];
const range = (count: number) =>
  Array.from({ length: count }, (_, index) => index);

const pathOf = (points: readonly Point[]) =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;

type Route = {
  shape: "body" | "tail" | "head";
  /** 前の数字・次の数字のマスへの向き。つながっていなければ null。 */
  back: Point | null;
  ahead: Point | null;
  /** 前の数字から見たその前、次の数字から見たその次への向き。 */
  backTurn: Point | null;
  aheadTurn: Point | null;
  /** どこにもつながっていないときの、しっぽから頭への向き。 */
  axis: Point;
  seed: number;
};

const isDiagonal = ([x, y]: Point) => Math.abs(x * y) > 0.1;

/** 頭の大きさ。斜めを向くときは、マスの対角の長さを使って大きくする。 */
const headSize = (facing: Point) =>
  isDiagonal(facing) ? { cheek: 41, snout: 62 } : { cheek: 40, snout: 52 };

/** 胴の中心から縁まで。s は、マスの中心から頭の側へ測った長さ。 */
function halfWidth({ shape, back, axis }: Route, s: number): number {
  if (shape === "head") {
    const { cheek } = headSize(back ?? axis);
    const neck = back ? 30 : 28;
    const swell = Math.cos((Math.min(1, Math.abs(s) / 42) * Math.PI) / 2) ** 2;
    const joint = back
      ? Math.min(1, Math.max(0, (-s - 34) / 16)) * (BODY - neck)
      : 0;
    return neck + (cheek - neck) * swell + joint;
  }
  if (shape === "tail") {
    const u = Math.min(1, Math.max(0, (24 - s) / 67));
    return BODY * (1 - u ** 1.7) + 4 * u;
  }
  return BODY;
}

/** 切れた胴の、マスの中心から割れ口まで。 */
const BREAK = 44;

/** 中心線の1点と、そこから両側の縁へ向かう向き・行ける長さ。 */
type Sample = {
  p: Point;
  left: Point;
  right: Point;
  leftMost: number;
  rightMost: number;
  half: number;
  s: number;
};

/** 胴の中心線。曲がり角は丸め、内側は角の二等分線より先へ出さない。頭の先としっぽの先は丸く閉じる。 */
function trace(route: Route): Sample[] {
  const { shape, back, ahead, backTurn, aheadTurn, axis } = route;
  const heading = ahead ? unit(ahead) : back ? opposite(unit(back)) : axis;
  const tailing = back ? unit(back) : opposite(heading);
  const startLength = back
    ? Math.hypot(...back) * 50
    : shape === "tail"
      ? 43
      : BREAK;
  const endLength = ahead
    ? Math.hypot(...ahead) * 50
    : shape === "head"
      ? 0
      : BREAK;
  const cosine = heading[0] * tailing[0] + heading[1] * tailing[1];
  const round = cosine < -0.99 ? 0 : cosine > 0.1 ? 26 : 36;
  // しっぽの先は横へ巻き、切れた胴は少しくねらせて、体の途中だと見せる。
  const sway = (r: number, length: number, linked: boolean) =>
    linked || shape === "head"
      ? 0
      : shape === "tail" && length === 43
        ? 13 * (r / length) ** 2.2
        : 6 * (r / length) ** 2;
  const line = [
    ...range(13).map((i) => {
      const r = startLength + ((round - startLength) * i) / 12;
      return {
        p: move(
          move([0, 0], tailing, r),
          [-tailing[1], tailing[0]],
          sway(r, startLength, !!back),
        ),
        s: -r,
      };
    }),
    ...(round
      ? range(14).map((i) => {
          const t = (i + 0.5) / 14;
          return {
            p: move(
              move([0, 0], tailing, (1 - t) ** 2 * round),
              heading,
              t ** 2 * round,
            ),
            s: round * (2 * t - 1),
          };
        })
      : []),
    ...range(endLength === 0 ? 0 : round ? 13 : 12).map((i) => {
      const r =
        endLength + ((round - endLength) * (round ? 12 - i : 11 - i)) / 12;
      return {
        p: move(
          move([0, 0], heading, r),
          [-heading[1], heading[0]],
          sway(r, endLength, !!ahead),
        ),
        s: r,
      };
    }),
  ];
  /** 角の二等分線。隣のマスの角は、そちらへ向かう半分だけに効く。 */
  const cornerAt = (cell: Point, from: Point, to: Point | null) => {
    const sum: Point = to ? move(from, unit(to), 1) : [0, 0];
    return Math.hypot(...sum) > 0.01
      ? [{ c: move([0, 0], cell, 100), b: unit(sum) }]
      : [];
  };
  const own = cornerAt([0, 0], heading, tailing);
  const behind = [
    ...own,
    ...(back ? cornerAt(back, opposite(unit(back)), backTurn) : []),
  ];
  const before = [
    ...own,
    ...(ahead ? cornerAt(ahead, opposite(unit(ahead)), aheadTurn) : []),
  ];
  const reach = (p: Point, m: Point, s: number) =>
    (s < 0 ? behind : before).reduce((most, { c, b }) => {
      const det = b[0] * m[1] - m[0] * b[1];
      const [dx, dy] = [c[0] - p[0], c[1] - p[1]];
      const t = (b[0] * dy - dx * b[1]) / det;
      const r = (m[0] * dy - m[1] * dx) / det;
      return t > 0 && r > 0 ? Math.min(most, t) : most;
    }, 99);
  const samples = line.map(({ p, s }, i): Sample => {
    const [from, to] = [line[i - 1]?.p ?? p, line[i + 1]?.p ?? p];
    const [tx, ty] = unit([to[0] - from[0], to[1] - from[1]]);
    const left: Point = [ty, -tx];
    const right = opposite(left);
    return {
      p,
      left,
      right,
      leftMost: reach(p, left, s),
      rightMost: reach(p, right, s),
      half: halfWidth(route, s),
      s,
    };
  });
  const cap = (end: Sample | undefined, along: Point, tip: number) =>
    end
      ? range(12).map((i) => {
          const angle = ((i + 1) / 12) * (Math.PI / 2);
          const [across, forward] = [Math.cos(angle), Math.sin(angle)];
          const turn = (side: Point) =>
            move([side[0] * across, side[1] * across], along, forward);
          const oval = 1 / Math.hypot(across / end.half, forward / tip);
          return {
            ...end,
            left: turn(end.left),
            right: turn(end.right),
            half:
              oval *
              (1 - (shape === "head" ? 0.11 : 0) * Math.sin(2 * angle) ** 2),
          };
        })
      : [];
  const [first, last] = [samples[0], samples.at(-1)];
  return [
    ...(shape === "tail" && first
      ? cap(first, [first.left[1], -first.left[0]], first.half).toReversed()
      : []),
    ...samples,
    ...(shape === "head" ? cap(last, heading, headSize(heading).snout) : []),
  ];
}

const at = (
  { p, left, right, leftMost, rightMost }: Sample,
  offset: number,
  slack = 0,
): Point =>
  offset > 0
    ? move(p, left, Math.min(Math.max(0, leftMost - slack), offset))
    : move(p, right, Math.min(Math.max(0, rightMost - slack), -offset));

/** 縁の1列・胴の3列・縁の1列。値は、中心から縁までを1とした位置。 */
const rows = [
  { low: 0.79, high: 1, edge: true },
  { low: 0.27, high: 0.79, edge: false },
  { low: -0.27, high: 0.27, edge: false },
  { low: -0.79, high: -0.27, edge: false },
  { low: -1, high: -0.79, edge: true },
];

type Station = {
  inner: Point;
  outer: Point;
  length: number;
  previous: Station | null;
};

/** 1列ぶんの帯を、列の長さに合わせて石に割る。どの列でも石の大きさがそろう。 */
function cutRow(
  samples: readonly Sample[],
  offsets: (half: number) => readonly [number, number],
  pitch: number,
  seed: number,
) {
  let last: Station | null = null;
  const stations = samples.map((sample): Station => {
    const [low, high] = offsets(sample.half);
    const [inner, outer] = [at(sample, low, 1.4), at(sample, high, 1.4)];
    const step = last
      ? (Math.hypot(inner[0] - last.inner[0], inner[1] - last.inner[1]) +
          Math.hypot(outer[0] - last.outer[0], outer[1] - last.outer[1])) /
        2
      : 0;
    last = { inner, outer, length: (last?.length ?? 0) + step, previous: last };
    return last;
  });
  const total = stations.at(-1)?.length ?? 0;
  const count = Math.max(1, Math.round(total / pitch));
  const joint = (k: number) =>
    ((k + (k === 0 || k === count ? 0 : (scatter(seed, k) - 0.5) * 0.3)) /
      count) *
    total;
  return range(count).flatMap((k) => {
    const [a, b] = [joint(k) + GAP / 2, joint(k + 1) - GAP / 2];
    const cuts = range(5).flatMap((i) => {
      const length = a + ((b - a) * i) / 4;
      const next = stations.find((station) => station.length >= length);
      if (!next) {
        return [];
      }
      const previous = next.previous ?? next;
      const t =
        (length - previous.length) / (next.length - previous.length || 1);
      return [
        {
          outer: mix(previous.outer, next.outer, t),
          inner: mix(previous.inner, next.inner, t),
        },
      ];
    });
    const polygon = [
      ...cuts.map(({ outer }) => outer),
      ...cuts.toReversed().map(({ inner }) => inner),
    ];
    let [area, cx, cy] = [0, 0, 0];
    let [px, py] = polygon.at(-1) ?? [0, 0];
    for (const [x, y] of polygon) {
      area += (px * y - x * py) / 2;
      cx += x / polygon.length;
      cy += y / polygon.length;
      [px, py] = [x, y];
    }
    if (Math.abs(area) < 14) {
      return [];
    }
    const [mx, my] = samples.reduce<Point>(
      (best, { p }) =>
        Math.hypot(p[0] - cx, p[1] - cy) <
        Math.hypot(best[0] - cx, best[1] - cy)
          ? p
          : best,
      [99, 99],
    );
    // 左上を向く面ほど明るい。
    const facing = ((mx - cx) * 0.6 + (my - cy) * 0.8) / BODY;
    return [
      {
        d: `${pathOf(polygon)}Z`,
        shade: facing + (scatter(seed, k, 5) - 0.5) * 0.55,
      },
    ];
  });
}

function cutPiece(route: Route) {
  const samples = trace(route);
  const body = stones.aged.map(() => "");
  const edge = golds.map(() => "");
  const open = {
    back: !route.back && route.shape !== "tail",
    ahead: !route.ahead && route.shape !== "head",
  };
  // 切れた胴の端は、列ごとに長さを変えて石を欠けさせ、割れ口に見せる。
  const strips = rows.map((_, index) => {
    const end = (side: number) =>
      BREAK - (index % 4 === 0 ? 8 : 1) - scatter(route.seed, index, side) * 6;
    const [from, to] = [-end(1), end(2)];
    return samples.filter(
      ({ s }) => (!open.back || s >= from) && (!open.ahead || s <= to),
    );
  });
  const fracture = (side: 0 | -1) =>
    rows.flatMap(({ low, high }, index) => {
      const end = strips[index]?.at(side);
      return end ? [at(end, high * end.half), at(end, low * end.half)] : [];
    });
  rows.forEach(({ low, high, edge: isEdge }, index) => {
    const tiles = cutRow(
      strips[index] ?? [],
      (half) => [low * half + GAP / 2, high * half - GAP / 2],
      isEdge ? 13 : 15.5,
      route.seed * 7 + index,
    );
    const [paths, middle, spread] = isEdge
      ? [edge, 1, 1.1]
      : [body, index === 2 ? 1.5 : 1.9, 2.6];
    for (const { d, shade } of tiles) {
      paths[
        Math.max(
          0,
          Math.min(paths.length - 1, Math.round(middle - shade * spread)),
        )
      ] += d;
    }
  });
  const framed = samples.filter(
    ({ s }) => (!open.back || s > -36) && (!open.ahead || s < 36),
  );
  const surround = [1, -1].flatMap((side) =>
    cutRow(
      framed,
      (half) => [side * (half + 3.5), side * (half + 11.5)],
      14,
      route.seed * 7 + 5 + side,
    ),
  );
  const outline = (line: readonly Sample[], side: number, rim = 0) =>
    line.map((sample) => at(sample, side * (sample.half + rim)));
  const left = outline(strips[0] ?? [], 1);
  const right = outline(strips[4] ?? [], -1);
  const [start, end] = [
    open.back ? fracture(0) : [],
    open.ahead ? fracture(-1) : [],
  ];
  return {
    body,
    edge,
    all: [...body, ...edge].join(""),
    surround: surround.map(({ d }) => d).join(""),
    bed: `${pathOf([...outline(framed, 1, 12.5), ...outline(framed, -1, 12.5).toReversed()])}Z`,
    fill: `${pathOf([...left, ...end, ...right.toReversed(), ...start.toReversed()])}Z`,
    // 割れ口の線は、縁の線へ少し重ねて角をつなぐ。
    sides: [
      left,
      right,
      [...left.slice(1, 2), ...start, ...right.slice(1, 2)],
      [...left.slice(-2, -1), ...end, ...right.slice(-2, -1)],
    ]
      .filter((_, index) => index < 2 || [start, end][index - 2]?.length)
      .map(pathOf)
      .join(""),
  };
}

const pieces = new Map<string, ReturnType<typeof cutPiece>>();

/** 同じ形の石の割りは、1度だけ計算する。 */
function buildPiece(route: Route) {
  const key = JSON.stringify(route);
  const piece = pieces.get(key) ?? cutPiece(route);
  pieces.set(key, piece);
  return piece;
}

type Built = ReturnType<typeof buildPiece>;

const Stones = memo(StonesFigure);

function StonesFigure({
  built,
  stone,
  rim = true,
}: {
  built: Built;
  stone: Stone;
  rim?: boolean;
}) {
  const aged = stone === "aged" || stone === "agedRed";
  const [grout, shine, sink] = aged
    ? ["#5d4e2c", 0.32, 0.6]
    : [stone === "fresh" ? "#b98a34" : "#d9a640", 0.95, 0.45];
  return (
    <>
      {rim && (
        <path
          d={built.sides}
          fill="none"
          stroke={DARK}
          strokeWidth="5"
          strokeLinejoin="round"
        />
      )}
      <path d={built.fill} fill={grout} />
      <path
        d={built.all}
        fill={DARK}
        fillOpacity={sink}
        transform="translate(1 1.3)"
      />
      <path
        d={built.all}
        fill="#fff"
        fillOpacity={shine}
        transform="translate(-.8 -1)"
      />
      {built.body.map((d, i) => (
        <path key={stones[stone][i]} d={d} fill={stones[stone][i]} />
      ))}
      {built.edge.map((d, i) => (
        <path key={golds[i]} d={d} fill={(aged ? agedGolds : golds)[i]} />
      ))}
    </>
  );
}

const numberTones = {
  aged: { fill: "#fff8e2", stroke: "#173744" },
  fresh: { fill: "#0b2c3a", stroke: "#c9f7ee" },
  agedRed: { fill: "#fff8e2", stroke: "#6d191f" },
  freshRed: { fill: "#7d0d18", stroke: "#ffe3da" },
} as const;

const stoneOf = ({
  given,
  separated,
}: Pick<TrialCell, "given" | "separated">) =>
  `${given ? "aged" : "fresh"}${separated ? "Red" : ""}` as const;

type NumberTextProps = {
  number: number;
  stone: keyof typeof numberTones;
  shift?: Point;
};

function NumberText({ number, stone, shift = [0, 0] }: NumberTextProps) {
  return (
    <text
      className="mosaic-snake-num"
      x={shift[0] - 1}
      y={shift[1]}
      dy="0.355em"
      strokeWidth="7"
      {...numberTones[stone]}
    >
      {number}
    </text>
  );
}

const angleOf = ([x, y]: Point) => (Math.atan2(y, x) * 180) / Math.PI;
const directionAt = (angle: number): Point => [
  Math.cos((angle * Math.PI) / 180),
  Math.sin((angle * Math.PI) / 180),
];

/** 鼻先と舌を置く所。頭の大きさに合わせてずらす。 */
const snoutAt = (angle: number) =>
  `rotate(${angle}) translate(${headSize(directionAt(angle)).snout - 47} 0)`;

/** 目は回さずに置き、照りをいつも左上にする。 */
function Eyes({ facing }: { facing: Point }) {
  return [1, -1].map((side) => {
    const [along, across] = isDiagonal(facing) ? [27, 30] : [23, 28];
    const [x, y] = move(
      move([0, 0], facing, along),
      [-facing[1], facing[0]],
      side * across,
    );
    const [px, py] = move([0, 0], facing, 1.8);
    return (
      <g key={side} transform={`translate(${x} ${y})`}>
        <circle
          className="mosaic-snake-lit mosaic-snake-late"
          r="24"
          fill="url(#mosaic-snake-eyeglow)"
        />
        <circle r="11" fill={DARK} />
        <circle r="9.6" fill="#d6a847" />
        <circle r="7.8" fill="#f8efd6" />
        <circle
          className="mosaic-snake-lit mosaic-snake-late"
          r="8"
          fill="url(#mosaic-snake-gem)"
        />
        <circle cx={px} cy={py} r="4.8" fill="#10212b" />
        <circle cx={px - 1.8} cy={py - 2.1} r="1.8" fill="#fff" />
      </g>
    );
  });
}

function listBodies({
  size,
  cells,
  links,
}: Pick<TrialFigureProps, "size" | "cells" | "links">) {
  const last = links.length + 1;
  /** つながっているときだけ、from から to のマスへの向きを返す。 */
  const toward = (from: number, to: number): Point | null => {
    const [a, b] = [cells.get(from), cells.get(to)];
    const linked = links[Math.min(from, to) - 1]?.state === "connected";
    return a && b && linked ? [b.column - a.column, b.row - a.row] : null;
  };
  return [...cells.values()]
    .sort((a, b) => a.number - b.number)
    .map((cell) => {
      const { number: n, x, y, row, column } = cell;
      const shape = n === 1 ? "tail" : n === last ? "head" : "body";
      // 離れた頭としっぽは、盤の内側へ向ける（しっぽの先は外側）。
      const inward =
        Math.round(Math.atan2(size * 50 - y, size * 50 - x) / (Math.PI / 4)) *
        (Math.PI / 4);
      const back = toward(n, n - 1);
      const axis: Point =
        shape === "body" ? [1, 0] : [Math.cos(inward), Math.sin(inward)];
      const route: Route = {
        shape,
        back,
        ahead: toward(n, n + 1),
        backTurn: toward(n - 1, n - 2),
        aheadTurn: toward(n + 1, n + 2),
        axis,
        seed: row * 11 + column,
      };
      return {
        ...cell,
        route,
        built: buildPiece(route),
        facing: back ? opposite(unit(back)) : axis,
      };
    });
}

/** つながった組の真ん中と向き。crossing は、先に描いた斜めの胴の上を渡るもの。 */
function listJoints({
  links,
  cells,
}: Pick<TrialFigureProps, "links" | "cells">) {
  const middles = new Set<string>();
  return new Map(
    links.flatMap(({ number, state }) => {
      const [a, b] = [cells.get(number), cells.get(number + 1)];
      if (state !== "connected" || !a || !b) {
        return [];
      }
      const middle = `${(a.x + b.x) / 2} ${(a.y + b.y) / 2}`;
      const crossing = middles.has(middle);
      middles.add(middle);
      return [
        [
          number,
          { middle, angle: angleOf([b.x - a.x, b.y - a.y]), crossing },
        ] as const,
      ];
    }),
  );
}

type SectionProps = {
  x: number;
  y: number;
  built: Built;
  /** いま延びた胴の、延びる前の形。延びた所が現れるまで下に敷いておく。 */
  before: Built | null;
  stone: ReturnType<typeof stoneOf>;
  polished: "lapis" | "bright";
  revealing: boolean;
  delay: string;
  /** 頭だけに渡す、顔の向き。 */
  headAngle: number | null;
  /** 前の数字との境目と、次の数字へ向かって先の胴の上を渡る所。 */
  jointMiddle: string | undefined;
  jointAngle: number | undefined;
  jointFresh: boolean;
  underMiddle: string | undefined;
  underAngle: number | undefined;
};

/** 1つの数字の胴。完成の姿は隠して先に描いておき、完成の瞬間は盤のクラスだけを変える。 */
function SectionFigure(props: SectionProps) {
  const { x, y, built, before, stone, headAngle } = props;
  const animationDelay = props.delay;
  return (
    <g>
      {props.underMiddle && (
        <g transform={`translate(${props.underMiddle})`}>
          <use
            href="#mosaic-snake-under"
            transform={`translate(1.5 3) rotate(${props.underAngle})`}
          />
        </g>
      )}
      <g transform={`translate(${x} ${y})`}>
        {headAngle !== null && (
          <g className="mosaic-snake-lit" transform={snoutAt(headAngle)}>
            <use href="#mosaic-snake-tongue" />
          </g>
        )}
        {before && (
          <g className="mosaic-snake-before">
            <Stones built={before} stone={stone} />
          </g>
        )}
        <g
          key={before ? "extended" : "whole"}
          className={props.revealing ? "mosaic-snake-reveal" : undefined}
        >
          <Stones built={built} stone={stone} />
        </g>
        <g
          className="mosaic-snake-lit mosaic-snake-restore"
          style={{ animationDelay }}
        >
          <Stones built={built} stone={props.polished} rim={false} />
        </g>
      </g>
      {props.jointMiddle && (
        <g transform={`translate(${props.jointMiddle})`}>
          <g className={props.jointFresh ? "mosaic-snake-set" : undefined}>
            <use
              href="#mosaic-snake-diamond"
              transform={`rotate(${props.jointAngle})`}
            />
            <g
              className="mosaic-snake-lit mosaic-snake-restore"
              style={{ animationDelay }}
            >
              <use
                href="#mosaic-snake-diamond-lit"
                transform={`rotate(${props.jointAngle})`}
              />
            </g>
          </g>
        </g>
      )}
    </g>
  );
}

type LabelProps = {
  number: number;
  x: number;
  y: number;
  built: Built;
  stone: ReturnType<typeof stoneOf>;
  ringed: boolean;
  dropping: boolean;
  delay: string;
  headAngle: number | null;
};

/** 胴の上に載せる、光・印・顔・数字。 */
function LabelFigure(props: LabelProps) {
  const { headAngle } = props;
  const facing = headAngle === null ? null : directionAt(headAngle);
  return (
    <g transform={`translate(${props.x} ${props.y})`}>
      <path
        className="mosaic-snake-gleam"
        style={{ animationDelay: props.delay }}
        d={props.built.fill}
        fill="#fffbe2"
      />
      {props.ringed && <use href="#mosaic-snake-ring" />}
      {headAngle !== null && facing && (
        <>
          <use href="#mosaic-snake-nostrils" transform={snoutAt(headAngle)} />
          <Eyes facing={facing} />
        </>
      )}
      <g className={props.dropping ? "mosaic-snake-drop" : undefined}>
        <NumberText
          number={props.number}
          stone={props.stone}
          shift={facing ? move([0, 0], facing, -6) : undefined}
        />
      </g>
    </g>
  );
}

const Section = memo(SectionFigure);
const Label = memo(LabelFigure);

function Figure({
  size,
  cells,
  emptyCells,
  links,
  placedNow,
  linkedNow,
  completed,
  clearing,
}: TrialFigureProps) {
  const last = links.length + 1;
  const bodies = useMemo(
    () => listBodies({ size, cells, links }),
    [size, cells, links],
  );
  const joints = useMemo(() => listJoints({ links, cells }), [links, cells]);
  const board = { width: size * 100, height: size * 100 };
  const delayOf = (n: number) =>
    `${Math.round(RUN_START_MS + (RUN_MS * (n - 1)) / last)}ms`;
  const headAngleOf = ({ number, facing }: (typeof bodies)[number]) =>
    number === last ? angleOf(facing) : null;
  const beforeOf = ({ number: n, route }: (typeof bodies)[number]) => {
    const [back, ahead] = [linkedNow.has(n - 1), linkedNow.has(n)];
    return route.shape === "body" && !placedNow.has(n) && (back || ahead)
      ? buildPiece({
          ...route,
          ...(back && { back: null, backTurn: null }),
          ...(ahead && { ahead: null, aheadTurn: null }),
        })
      : null;
  };
  const state = `${completed ? "mosaic-snake-done" : ""} ${clearing ? "mosaic-snake-run" : ""}`;
  return (
    <g className={state}>
      <style>{css}</style>
      <Defs />
      <Frame size={size} />
      <rect {...board} fill="#a99a7f" />
      <rect {...board} fill="url(#mosaic-snake-floor)" />
      {emptyCells.map(({ row, column, x, y }) => (
        <use
          key={`${row}-${column}`}
          href={`#mosaic-snake-hole-${Math.floor(scatter(row, column) * holes.length)}`}
          x={x}
          y={y}
        />
      ))}
      <g fill="#a3947a">
        {bodies.map(({ number, x, y, built }) => (
          <path key={number} transform={`translate(${x} ${y})`} d={built.bed} />
        ))}
      </g>
      <g fill="#f1e9d6">
        {bodies.map(({ number, x, y, built }) => (
          <path
            key={number}
            transform={`translate(${x} ${y})`}
            d={built.surround}
          />
        ))}
      </g>
      <rect
        className="mosaic-snake-lit mosaic-snake-late"
        {...board}
        fill="url(#mosaic-snake-sun)"
      />
      {bodies.map((body) => {
        const { number: n } = body;
        const [joint, under] = [joints.get(n - 1), joints.get(n)];
        const before = beforeOf(body);
        return (
          <Section
            key={`${n}-${body.row}-${body.column}`}
            x={body.x}
            y={body.y}
            built={body.built}
            before={before}
            stone={stoneOf(body)}
            polished={body.given ? "lapis" : "bright"}
            revealing={placedNow.has(n) || before !== null}
            delay={delayOf(n)}
            headAngle={headAngleOf(body)}
            jointMiddle={joint?.middle}
            jointAngle={joint?.angle}
            jointFresh={linkedNow.has(n - 1)}
            underMiddle={under?.crossing ? under.middle : undefined}
            underAngle={under?.angle}
          />
        );
      })}
      {bodies.map((body) => (
        <Label
          key={`${body.number}-${body.row}-${body.column}`}
          number={body.number}
          x={body.x}
          y={body.y}
          built={body.built}
          stone={stoneOf(body)}
          ringed={body.ringed}
          dropping={placedNow.has(body.number)}
          delay={delayOf(body.number)}
          headAngle={headAngleOf(body)}
        />
      ))}
    </g>
  );
}

const loose = buildPiece({
  shape: "body",
  back: null,
  ahead: null,
  backTurn: null,
  aheadTurn: null,
  axis: [1, 0],
  seed: 4,
});

function Piece({ number, selected }: TrialPieceProps) {
  return (
    <g transform="translate(50 50)">
      <path
        d={loose.fill}
        fill="#3f3522"
        fillOpacity="0.4"
        transform="translate(3 5)"
      />
      <Stones built={loose} stone="fresh" />
      {selected && (
        <>
          <circle r="46" fill="none" stroke="#fff8e6" strokeWidth="9" />
          <circle r="46" fill="none" stroke={RING} strokeWidth="5.5" />
        </>
      )}
      <NumberText number={number} stone="fresh" />
    </g>
  );
}

const css = `
.mosaic-snake-num{font-family:ui-sans-serif,system-ui,sans-serif;font-weight:750;font-size:45px;letter-spacing:-.045em;font-variant-numeric:tabular-nums;text-anchor:middle;paint-order:stroke;stroke-linejoin:round}
.mosaic-snake-gleam,.mosaic-snake-before{opacity:0}
.mosaic-snake-gleam,.mosaic-snake-lit{display:none}
.mosaic-snake-done .mosaic-snake-lit,.mosaic-snake-run .mosaic-snake-gleam{display:inline}
@media (prefers-reduced-motion:no-preference){
.mosaic-snake-reveal{animation:mosaic-snake-fade 180ms ease-out backwards}
.mosaic-snake-before{animation:mosaic-snake-before 200ms linear}
.mosaic-snake-drop{animation:mosaic-snake-drop 210ms cubic-bezier(.2,.8,.3,1) backwards}
.mosaic-snake-set{animation:mosaic-snake-set 170ms cubic-bezier(.2,.9,.3,1.5) 110ms backwards}
.mosaic-snake-run .mosaic-snake-restore{animation:mosaic-snake-fade 260ms ease-out backwards}
.mosaic-snake-run .mosaic-snake-gleam{animation:mosaic-snake-gleam 460ms ease-out}
.mosaic-snake-run .mosaic-snake-late{animation:mosaic-snake-fade 420ms ease-out ${RUN_END_MS}ms backwards}
.mosaic-snake-run .mosaic-snake-flick{animation:mosaic-snake-flick 520ms ease-in-out ${RUN_END_MS + 80}ms backwards}
}
@keyframes mosaic-snake-drop{from{opacity:0;transform:scale(1.22)}}
@keyframes mosaic-snake-set{from{opacity:0;transform:scale(.2)}}
@keyframes mosaic-snake-fade{from{opacity:0}}
@keyframes mosaic-snake-gleam{0%{opacity:0}35%{opacity:.75}100%{opacity:0}}
@keyframes mosaic-snake-before{0%,85%{opacity:1}100%{opacity:0}}
@keyframes mosaic-snake-flick{0%{transform:translateX(-26px)}30%,75%{transform:translateX(4px)}50%{transform:translateX(-12px)}100%{transform:none}}
`;

// 床の石は1マスに7列。欠けた所は、その内側の6列ぶん。模様は4マスごとにくり返す。
const FLOOR_STEP = 100 / 7;
const FLOOR_COUNT = 28;
const floorTones = ["#e6dcc6", "#ded2b8", "#d5c7aa", "#cbbb9c"];

const floor = floorTones.map((tone, index) => ({
  tone,
  d: range(FLOOR_COUNT ** 2)
    .map((i) => [i % FLOOR_COUNT, Math.floor(i / FLOOR_COUNT)] as const)
    .filter(
      ([column, row]) =>
        Math.floor(scatter(row, column, 9) ** 1.4 * floorTones.length) ===
        index,
    )
    .map(([column, row]) => {
      const corners: Point[] = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ];
      const tile = corners.map(([u, v], k): Point => {
        const j = (axis: number) =>
          1 + scatter(row, column, k * 2 + axis) * 1.4;
        return [
          (column + u) * FLOOR_STEP + (u ? -j(0) : j(0)),
          (row + v) * FLOOR_STEP + (v ? -j(1) : j(1)),
        ];
      });
      return `${pathOf(tile)}Z`;
    })
    .join(""),
}));

/** 石の抜けた所。隅に残った石を変えて、欠け方をばらつかせる。 */
const holes = [[0], [1, 2], [3], [2], [0, 2], [1]].map((kept, index) => {
  const [r, s] = [3 * FLOOR_STEP - 0.6, 2 * FLOOR_STEP - 0.6];
  const corners: Point[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const rim = corners.flatMap(([u, v], k): Point[] => {
    const notch: Point[] = [
      [u * r, v * s],
      [u * s, v * s],
      [u * s, v * r],
    ];
    return kept.includes(k)
      ? u * v > 0
        ? notch
        : notch.toReversed()
      : [[u * r, v * r]];
  });
  return {
    rim: `${pathOf(rim)}Z`,
    grit: range(26)
      .map((i) => {
        const [x, y] = [scatter(i, index, 1), scatter(i, index, 2)].map((t) =>
          ((t - 0.5) * 72).toFixed(1),
        );
        return `M${x} ${y}h.01`;
      })
      .join(""),
  };
});

function Defs() {
  return (
    <defs>
      <pattern
        id="mosaic-snake-floor"
        x={-FLOOR_STEP / 2}
        y={-FLOOR_STEP / 2}
        width={FLOOR_COUNT * FLOOR_STEP}
        height={FLOOR_COUNT * FLOOR_STEP}
        patternUnits="userSpaceOnUse"
      >
        {floor.map(({ tone, d }) => (
          <path key={tone} d={d} fill={tone} />
        ))}
      </pattern>
      <radialGradient id="mosaic-snake-eyeglow">
        <stop offset="0.3" stopColor="#ffd45e" stopOpacity="0.95" />
        <stop offset="1" stopColor="#ffd45e" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="mosaic-snake-gem" cx="0.4" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#fff7c4" />
        <stop offset="0.5" stopColor="#ffc93d" />
        <stop offset="1" stopColor="#f08a1c" />
      </radialGradient>
      <radialGradient id="mosaic-snake-sun" cx="0.3" cy="0.2" r="1">
        <stop offset="0" stopColor="#fff3c4" stopOpacity="0.75" />
        <stop offset="1" stopColor="#ffd98a" stopOpacity="0.25" />
      </radialGradient>
      <linearGradient id="mosaic-snake-mortar" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#968669" />
        <stop offset="1" stopColor="#b3a389" />
      </linearGradient>
      {holes.map(({ rim, grit }, i) => (
        <symbol key={rim} id={`mosaic-snake-hole-${i}`} overflow="visible">
          <clipPath id={`mosaic-snake-rim-${i}`}>
            <path d={rim} />
          </clipPath>
          <path
            d={rim}
            fill="url(#mosaic-snake-mortar)"
            stroke="#75664c"
            strokeWidth="1.6"
          />
          <g
            clipPath={`url(#mosaic-snake-rim-${i})`}
            fill="none"
            strokeLinejoin="round"
          >
            <path
              d={grit}
              stroke="#7d6d52"
              strokeOpacity="0.55"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d={grit}
              stroke="#cdbfa3"
              strokeOpacity="0.8"
              strokeWidth="1.8"
              strokeLinecap="round"
              transform="rotate(90)"
            />
            {[13, 9, 5].map((width) => (
              <path
                key={width}
                d={rim}
                stroke="#443721"
                strokeOpacity="0.17"
                strokeWidth={width}
                transform="translate(2 2.8)"
              />
            ))}
            <path
              d={rim}
              stroke="#d8cbb0"
              strokeWidth="2.4"
              transform="translate(-.8 -1)"
            />
          </g>
        </symbol>
      ))}
      <symbol id="mosaic-snake-under" overflow="visible">
        {[78, 72].map((height) => (
          <rect
            key={height}
            x="-30"
            y={-height / 2}
            width="60"
            height={height}
            fill="#0c1a20"
            fillOpacity="0.32"
          />
        ))}
      </symbol>
      {(
        [
          ["", "#d5a744", "#f4e6c0", "#fff8e2"],
          ["-lit", "#f3c44f", "#fff3c8", "#ffffff"],
        ] as const
      ).map(([suffix, gold, ivory, light]) => (
        <symbol
          key={gold}
          id={`mosaic-snake-diamond${suffix}`}
          overflow="visible"
        >
          <path
            d="M-14 0L0 -23L14 0L0 23Z"
            fill={DARK}
            stroke={DARK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M-13 -.9L-.8 -21V-13L-8 -.9ZM13 -.9L.8 -21V-13L8 -.9ZM-13 .9L-.8 21V13L-8 .9ZM13 .9L.8 21V13L8 .9Z"
            fill={gold}
          />
          <path d="M-6.6 0L0 -11L6.6 0L0 11Z" fill={ivory} />
          <path d="M-6.6 0L0 -11L2 -7.8L-4.4 2.8Z" fill={light} />
        </symbol>
      ))}
      <symbol id="mosaic-snake-tongue" overflow="visible">
        <g
          className="mosaic-snake-flick"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d="M40 0H53L61 -5.5M53 0L61 5.5"
            stroke="#5e1518"
            strokeWidth="7"
          />
          <path
            d="M40 0H53L61 -5.5M53 0L61 5.5"
            stroke="#e2574c"
            strokeWidth="3.8"
          />
        </g>
      </symbol>
      <symbol id="mosaic-snake-nostrils" overflow="visible">
        <path
          d="M37.5 -5.5h1.6M37.5 5.5h1.6"
          stroke={DARK}
          strokeWidth="3.4"
          strokeLinecap="round"
        />
      </symbol>
      <symbol id="mosaic-snake-ring" overflow="visible">
        <circle r="44" fill="none" stroke="#fff8e6" strokeWidth="9.5" />
        <circle r="44" fill="none" stroke={RING} strokeWidth="6" />
      </symbol>
    </defs>
  );
}

/** 盤を囲む、紺と金の石の一列。金の石は、マスの境目にそろえる。 */
function Frame({ size }: { size: number }) {
  const board = size * 100;
  const width = size * 2.1;
  return (
    <>
      <rect
        x={-width - 2}
        y={-width - 2}
        width={board + width * 2 + 4}
        height={board + width * 2 + 4}
        fill="#4a3d28"
      />
      {[0, 90, 180, 270].map((angle) => (
        <g
          key={angle}
          transform={`rotate(${angle} ${board / 2} ${board / 2}) translate(0 ${-width / 2})`}
        >
          <path
            d={`M0 0H${board}`}
            stroke="#2f6272"
            strokeWidth={width - 2}
            strokeDasharray="13.1 1.186"
            strokeDashoffset="-.6"
          />
          <path
            d={`M${-width / 2 - FLOOR_STEP / 2 + 0.6} 0h13.1M${100 - FLOOR_STEP / 2 + 0.6} 0H${board - 50}`}
            stroke="#dcb052"
            strokeWidth={width - 2}
            strokeDasharray="13.1 86.9"
          />
        </g>
      ))}
    </>
  );
}

/** 石の地のむら。1枚の絵として1度だけ描かれる。 */
function grain(frequency: string, alpha: string) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'><filter id='g' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='4' seed='11' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.45  0 0 0 0 0.38  0 0 0 0 0.28  0 0 0 ${alpha}'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const stoneGrain = grain("0.35", "0.5 -0.2");
const slabs = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='340' height='352'><g fill='none' stroke-width='1.5'><path stroke='#9d917b' stroke-opacity='.45' d='M0 88H340M0 264H340M1 0V88M1 264V352M171 88V264'/><path stroke='#fffdf4' stroke-opacity='.75' d='M0 89.5H340M0 265.5H340M2.5 0V88M2.5 266V352M172.5 90V264'/></g></svg>",
)}")`;

// 土台の内側の枠の影へそのまま入る。明るい線の内に暗い線を重ね、石の明暗によらず見せる。
const FOCUS = `#fffaf0, inset 0 0 0 5px ${DARK}`;

export const world: TrialWorld = {
  id: "mosaic-snake",
  label: "モザイクの蛇",
  Page: () => (
    <div
      className="size-full"
      style={{
        backgroundColor: "#ddd5c5",
        backgroundImage: `radial-gradient(ellipse 100% 70% at 25% 10%, rgb(255 252 240 / 0.6), transparent), ${slabs}, ${stoneGrain}`,
        backgroundPosition: "center top",
      }}
    />
  ),
  boardStyle: {
    "--bead-focus": FOCUS,
    borderRadius: 3,
    backgroundColor: "#8f8066",
    boxShadow:
      "0 0 0 10px #d3c6aa, 0 0 0 11px #8b7c61, 0 4px 11px 10px rgb(70 55 30 / 0.28)",
  } as CSSProperties,
  Figure,
  padStyle: {
    "--bead-hollow": "#857658",
    "--bead-focus": FOCUS,
    backgroundColor: "#a5957a",
    backgroundImage: stoneGrain,
    boxShadow:
      "inset 2px 4px 7px rgb(60 46 22 / 0.6), inset 0 -1px 0 rgb(255 248 225 / 0.5), 0 0 0 4px #e0d5bd, 0 0 0 5px #9a8b6e, 0 2px 6px 4px rgb(70 55 30 / 0.2)",
  } as CSSProperties,
  Piece,
  clearMs: CLEAR_MS,
};
