import { type CSSProperties, memo, type ReactNode } from "react";

import type {
  TrialCell,
  TrialFigureProps,
  TrialPieceProps,
  TrialWorld,
} from "@/games/number-snake/ui/world-trial/trial-world";

// 光は左上から。節は、縁・左上へ寄せた明るみの重なり・木目・右下へ落ちる影の順に描く。

const CLEAR_MS = 2100;
const CLEAR_RUN_START_MS = 80;
const CLEAR_RUN_MS = 1150;
const CLEAR_FINISH_MS = CLEAR_RUN_START_MS + CLEAR_RUN_MS + 100;

const BODY = 64;
const HALF = BODY / 2;
/** 胴のまわりに残す、フェルトのすき間の外側まで。 */
const GAP = BODY + 13;
const RING = "#fffdf2";
const RING_EDGE = "#1f3440";

type Point = readonly [x: number, y: number];
type Place = { x: number; y: number };
type Material = "paint" | "bare" | "paint-red" | "bare-red";

const materials: Record<
  Material,
  {
    edge: string;
    dark: string;
    light: string;
    mark: string;
    ink: string;
    emboss: string;
    grain: string;
  }
> = {
  paint: {
    edge: "#0b2f26",
    dark: "#123f33",
    light: "#33806a",
    mark: "#f3e3bd",
    ink: "#fff8e6",
    emboss: "#0a2a21",
    grain: "dark",
  },
  bare: {
    edge: "#76481d",
    dark: "#b27a3e",
    light: "#fae1b2",
    mark: "#1f5f4d",
    ink: "#331a08",
    emboss: "#fff3d6",
    grain: "warm",
  },
  "paint-red": {
    edge: "#560c0c",
    dark: "#7c1613",
    light: "#d9483a",
    mark: "#f3e3bd",
    ink: "#fff8e6",
    emboss: "#560c0c",
    grain: "dark",
  },
  "bare-red": {
    edge: "#a31a14",
    dark: "#cf6a52",
    light: "#ffd6c4",
    mark: "#a31a14",
    ink: "#970f0d",
    emboss: "#fff0e6",
    grain: "warm",
  },
};

function mix(from: string, to: string, t: number): string {
  const channel = (color: string, at: number) =>
    Number.parseInt(color.slice(at, at + 2), 16);
  return `rgb(${[1, 3, 5]
    .map((at) => Math.round(channel(from, at) * (1 - t) + channel(to, at) * t))
    .join(" ")})`;
}

/** 丸棒の明るみ。外から内へ、細くしながら光の側へ寄せて重ねる。 */
const SHADE_STEPS = 7;
const shades = Array.from({ length: SHADE_STEPS }, (_, index) => {
  const t = index / (SHADE_STEPS - 1);
  return {
    width: BODY * (1 - 0.8 * t ** 1.15),
    shift: [-6 * t, -10 * t] as Point,
    t: t ** 0.8,
  };
});

/** 布の毛羽や板の木目。1枚の絵として1度だけ描かれる。 */
function noise(
  frequency: string,
  octaves: number,
  colorMatrix: string,
  size: number,
) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><filter id='g' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='${octaves}' seed='11' stitchTiles='stitch'/><feColorMatrix values='${colorMatrix}'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const feltFibers = noise(
  "0.8",
  3,
  "0 0 0 0 0.86  0 0 0 0 0.93  0 0 0 0 0.96  0 0 0 0.6 -0.24",
  240,
);
const tableGrain = noise(
  "0.006 0.16",
  4,
  "0 0 0 0 0.5  0 0 0 0 0.37  0 0 0 0 0.22  0 0 0 0.55 -0.2",
  480,
);

const css = `
.wood-snake-num{font-family:ui-sans-serif,system-ui,sans-serif;font-weight:750;font-size:43px;letter-spacing:-.045em;font-variant-numeric:tabular-nums;text-anchor:middle}
.wood-snake-drop,.wood-snake-mark,.wood-snake-wave,.wood-snake-nod{transform-box:fill-box;transform-origin:center}
.wood-snake-lid{transform:translateY(-25px)}
@media (prefers-reduced-motion:no-preference){
.wood-snake-drop{animation:wood-snake-drop 190ms cubic-bezier(.3,.1,.3,1.25) backwards}
.wood-snake-mark{animation:wood-snake-mark 150ms cubic-bezier(.2,.9,.3,1.4) 130ms backwards}
.wood-snake-run .wood-snake-wave{animation:wood-snake-wave 520ms ease-in-out backwards}
.wood-snake-run .wood-snake-polish{animation:wood-snake-fade 420ms ease-out backwards}
.wood-snake-run .wood-snake-late{animation:wood-snake-fade 480ms ease-out ${CLEAR_FINISH_MS}ms backwards}
.wood-snake-run .wood-snake-tongue{animation:wood-snake-tongue 520ms cubic-bezier(.2,.9,.3,1.2) ${CLEAR_FINISH_MS}ms backwards}
.wood-snake-run .wood-snake-nod{animation:wood-snake-nod 460ms ease-out ${CLEAR_FINISH_MS - 60}ms backwards}
.wood-snake-run .wood-snake-lid{animation:wood-snake-blink 340ms ease-in-out ${CLEAR_FINISH_MS}ms backwards}
}
@keyframes wood-snake-drop{0%{transform:translate(-3px,-16px) scale(1.16)}70%{transform:scale(.97)}}
@keyframes wood-snake-mark{from{transform:scale(0)}}
@keyframes wood-snake-fade{from{opacity:0}}
@keyframes wood-snake-wave{30%{transform:translate(var(--wx),var(--wy)) scale(1.07)}68%{transform:translate(calc(var(--wx)*-.6),calc(var(--wy)*-.6))}}
@keyframes wood-snake-nod{40%{transform:scale(1.14)}}
@keyframes wood-snake-tongue{0%{transform:scaleX(0)}40%{transform:scaleX(1.15)}60%{transform:scaleX(.7)}}
@keyframes wood-snake-blink{0%,100%{transform:translateY(-25px)}40%,60%{transform:none}}
`;

/** 継ぎ目なく並ぶ木目の1本。 */
function grainLine(y: number, bend: number, phase: number): string {
  const at = (x: number) =>
    y +
    bend * Math.sin((x / 240) * Math.PI * 2 + phase) +
    bend * 0.4 * Math.sin((x / 240) * Math.PI * 6 + phase * 2);
  return Array.from({ length: 21 }, (_, index) => {
    const x = index * 12;
    return `${index === 0 ? "M" : "L"}${x} ${at(x).toFixed(1)}`;
  }).join("");
}

const grainLines = Array.from({ length: 17 }, (_, index) => ({
  d: grainLine(index * 7.1 + 3, 1.2 + ((index * 5) % 4) * 0.6, index * 0.4),
  width: 0.7 + ((index * 7) % 5) * 0.4,
  opacity: 0.35 + ((index * 3) % 4) * 0.18,
}));

const GRAIN_ANGLES = [0, 45, 90, 135];

function DefsBody({ extent }: { extent: number }) {
  return (
    <defs>
      {(["dark", "warm"] as const).map((tone) =>
        GRAIN_ANGLES.map((angle) => (
          <pattern
            key={tone + angle}
            id={`wood-snake-grain-${tone}-${angle}`}
            width="240"
            height="120"
            patternUnits="userSpaceOnUse"
            patternTransform={`rotate(${angle}) translate(13 7)`}
          >
            <g
              fill="none"
              stroke={tone === "warm" ? "#8f5418" : "#061d16"}
              opacity={tone === "warm" ? 0.42 : 0.16}
            >
              {grainLines.map(({ d, width, opacity }) => (
                <path
                  key={d}
                  d={d}
                  strokeWidth={width}
                  strokeOpacity={opacity}
                />
              ))}
            </g>
          </pattern>
        )),
      )}
      <clipPath id="wood-snake-board">
        <rect width={extent} height={extent} />
      </clipPath>
      <clipPath id="wood-snake-eye">
        <ellipse rx="11.500" ry="8.600" />
      </clipPath>
      {/* 盤の地（150度の濃淡）と同じ色 */}
      <linearGradient
        id="wood-snake-felt"
        gradientUnits="userSpaceOnUse"
        x1={extent * 0.1585}
        y1={extent * -0.0915}
        x2={extent * 0.8415}
        y2={extent * 1.0915}
      >
        <stop offset="0" stopColor="#819aa7" />
        <stop offset="1" stopColor="#657e8d" />
      </linearGradient>
      <radialGradient id="wood-snake-dimple" cx="0.62" cy="0.7" r="0.62">
        <stop offset="0" stopColor="#7d95a2" />
        <stop offset="0.6" stopColor="#647d8b" />
        <stop offset="1" stopColor="#465d6a" />
      </radialGradient>
      <radialGradient
        id="wood-snake-sun"
        gradientUnits="userSpaceOnUse"
        cx={extent * 0.35}
        cy={extent * 0.25}
        r={extent * 0.95}
      >
        <stop offset="0" stopColor="#fffaf0" stopOpacity="0.6" />
        <stop offset="0.6" stopColor="#fff3dc" stopOpacity="0.34" />
        <stop offset="1" stopColor="#fff3dc" stopOpacity="0.16" />
      </radialGradient>
      <symbol id="wood-snake-empty" viewBox="-50 -50 100 100">
        <circle r="21" fill="url(#wood-snake-dimple)" />
        <path
          d="M-13 16.5A21 21 0 0 0 20.8 3"
          fill="none"
          stroke="#c3d3da"
          strokeOpacity="0.55"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </symbol>
    </defs>
  );
}

const Defs = memo(DefsBody);

/** 影の落ちる向きと長さ。 */
const SHADOW_SHIFT: Point = [4.5, 8];

type Shape = {
  /** 節の中心線（盤の座標）。 */
  line: string;
  /** 胴のまわりのすき間と影の線。つながった関節の先は隣の節に任せ、途切れさせない。 */
  around: string;
  /** `around` を影の分だけずらしても、関節の所で前後の節の影と途切れず重ならない線。 */
  shade: string;
  /** 前後の数字を示す輪の線。大きい数字の側も、関節の手前で丸く閉じる。 */
  ring: string;
  /** つながっていない端の、丸みの中心と向き。 */
  roundEnds: Point[];
  freeEnds: { at: Point; angle: number }[];
  grainAngle: number;
  /** 光の側の肩に走る照り。 */
  gloss: string;
  /** 頭・しっぽの輪郭。中心を原点に、+x を顔（しっぽは胴）の向きとして描く。 */
  end: { d: string; angle: number } | null;
  /** 目に場所を譲るための、頭の数字のずれ。 */
  numberShift?: Point;
};

/** 首より広い頬から鼻先へ細くなる頭。`neck` は首の後ろの端まで。 */
const headPath = (neck: number) =>
  `M${-neck}-13C${-neck}-20-46-22-41-24C-32-27-27-48-4-48C20-48 37-37 50-20C60-7 60 7 50 20C37 37 20 48-4 48C-27 48-32 27-41 24C-46 22${-neck} 20${-neck} 13Z`;
const TAIL =
  "M2-32C-8-31-13-25-20-20C-29-13-36-11-45-15C-51-18-57-20-59-15.500C-61-10-54-2-46 2.500C-36 8-31 13-22 20C-14 27-8 31 2 32Z";

const angleOf = ([x, y]: Point) => (Math.atan2(y, x) * 180) / Math.PI;
const unit = ([x, y]: Point): Point => {
  const length = Math.hypot(x, y) || 1;
  return [x / length, y / length];
};

/** 中心から `leg` の向きへ伸びる胴の、光の側の肩の線。 */
function glossLine(
  [x, y]: Point,
  leg: Point | null,
  other: Point | null,
): string {
  // 両端の細い、薄いレンズの形。
  const lens = ([ax, ay]: Point, [bx, by]: Point, nx: number, ny: number) => {
    const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
    return `M${ax} ${ay}Q${mx + nx} ${my + ny} ${bx} ${by}Q${mx - nx} ${my - ny} ${ax} ${ay}Z`;
  };
  if (!leg) {
    return other ? "" : lens([x - 24, y - 21], [x + 18, y - 21], 0, 5);
  }
  const [dx, dy] = unit(leg);
  const side = dy * 0.5 - dx > 0 ? 1 : -1;
  const [nx, ny]: Point = [-dy * side, dx * side];
  const inside = other !== null && nx * other[0] + ny * other[1] > 0.01;
  const from = inside ? 26 : other ? 0 : -14;
  const to = Math.hypot(...leg) * 50 - 8;
  const at = (length: number): Point => [
    x + dx * length + nx * 22,
    y + dy * length + ny * 22,
  ];
  return to - from > 30 ? lens(at(from), at(to), nx * 5, ny * 5) : "";
}

/** 節の形。`back` は1つ小さい数字、`front` は1つ大きい数字のある向き（つながっているときだけ）。 */
function shapeOf(
  { x, y }: Pick<TrialCell, "x" | "y">,
  back: Point | null,
  front: Point | null,
  kind: "body" | "head" | "tail",
  inward: Point,
): Shape {
  const at = ([dx, dy]: Point, length: number): Point => [
    x + dx * length,
    y + dy * length,
  ];
  const away = ([dx, dy]: Point): Point => [-dx, -dy];
  // 大きい数字の節の丸い端が、小さい数字の節の端にかぶさって関節になる。
  const joint = (to: Point, inset: number) =>
    at(unit(to), Math.hypot(...to) * 50 - inset);
  const facing =
    kind === "head"
      ? back
        ? away(unit(back))
        : inward
      : kind === "tail"
        ? front
          ? unit(front)
          : inward
        : ([1, 0] as Point);
  const alone = !back && !front;
  const free = kind === "body" ? (alone ? 11 : 9) : 6;
  const start = back
    ? joint(back, HALF - 3)
    : at(
        front ? away(unit(front)) : kind === "tail" ? facing : away(facing),
        kind === "tail" ? 0 : free,
      );
  const end = front
    ? joint(front, 0)
    : at(back && kind === "body" ? away(unit(back)) : facing, free);
  // 外側はマスの真ん中を回る丸い角、内側は小さく丸めた角にする。
  const bend = 19;
  const inner =
    back && front
      ? `M${at(unit(back), bend)}Q${x} ${y} ${at(unit(front), bend)}`
      : "";
  const along: Point = [
    end[0] - start[0] || (alone ? 1 : 0),
    end[1] - start[1],
  ];
  const grainAngle =
    (((Math.round(angleOf(along) / 45) * 45) % 180) + 180) % 180;
  const freeEnds: Shape["freeEnds"] = [];
  if (kind === "body" && !back) {
    freeEnds.push({ at: start, angle: front ? angleOf(away(front)) : 180 });
  }
  if (kind === "body" && !front) {
    freeEnds.push({ at: end, angle: back ? angleOf(away(back)) : 0 });
  }
  const unshifted = ([px, py]: Point, leg: Point | null): Point => {
    const [dx, dy] = unit(leg ?? [0, 0]);
    const along = SHADOW_SHIFT[0] * dx + SHADOW_SHIFT[1] * dy;
    return [px - along * dx, py - along * dy];
  };
  const reach = front ? joint(front, 3 - HALF) : end;
  const diagonal = facing[0] !== 0 && facing[1] !== 0;
  return {
    line: `M${start}L${x} ${y}L${end}${inner}`,
    around: `M${start}L${x} ${y}L${reach}`,
    shade: `M${unshifted(start, back)}L${x} ${y}L${unshifted(reach, front)}`,
    ring: `M${start}L${x} ${y}L${front ? joint(front, HALF - 2) : end}`,
    roundEnds: [...(back ? [] : [start]), ...(front ? [] : [end])],
    freeEnds,
    gloss: [back, front]
      .map((leg, index) => glossLine([x, y], leg, index === 0 ? front : back))
      .join(""),
    grainAngle,
    numberShift: kind === "head" ? [facing[0] * -8, facing[1] * -8] : undefined,
    end:
      kind === "body"
        ? null
        : {
            d:
              kind === "head" ? headPath(back ? 42 : diagonal ? 58 : 50) : TAIL,
            angle: angleOf(facing),
          },
  };
}

/** 節の形を、太さ `width` の1色で塗る。 */
function Solid({
  shape,
  x,
  y,
  width,
  color,
  shift = [0, 0],
  line = "line",
}: {
  shape: Shape;
  x: number;
  y: number;
  width: number;
  color: string;
  shift?: Point;
  line?: "line" | "around" | "shade" | "ring";
}) {
  const grow = width - BODY;
  const cut = line === "around" || line === "shade";
  return (
    <g transform={shift[0] || shift[1] ? `translate(${shift})` : undefined}>
      <path
        d={shape[line]}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeLinecap={cut ? "butt" : "round"}
        strokeLinejoin="round"
      />
      {cut &&
        shape.roundEnds.map(([endX, endY]) => (
          <circle
            key={`${endX},${endY}`}
            cx={endX}
            cy={endY}
            r={width / 2}
            fill={color}
          />
        ))}
      {shape.end && (
        <path
          d={shape.end.d}
          fill={color}
          stroke={grow > 0 ? color : undefined}
          strokeWidth={grow > 0 ? grow : undefined}
          strokeLinejoin="round"
          transform={`translate(${x} ${y}) rotate(${shape.end.angle})${grow < 0 ? ` scale(${width / BODY})` : ""}`}
        />
      )}
    </g>
  );
}

function Digits({
  x,
  y,
  number,
  material,
}: {
  x: number;
  y: number;
  number: number;
  material: Material;
}) {
  const { ink, emboss } = materials[material];
  return (
    <>
      <text
        className="wood-snake-num"
        x={x - 1}
        y={y + 1.6}
        dy="0.355em"
        fill={emboss}
        fillOpacity="0.75"
      >
        {number}
      </text>
      <text className="wood-snake-num" x={x - 1} y={y} dy="0.355em" fill={ink}>
        {number}
      </text>
    </>
  );
}

/** 木の節1つ。`children` は数字の下に入る模様。 */
function Segment({
  shape,
  x,
  y,
  number,
  material,
  children,
}: {
  shape: Shape;
  x: number;
  y: number;
  number: number;
  material: Material;
  children?: ReactNode;
}) {
  const { edge, dark, light, grain, mark } = materials[material];
  const at = { shape, x, y };
  const glossy = material === "paint" || material === "paint-red";
  return (
    <>
      <Solid {...at} width={BODY + 3} color={edge} />
      {shades.map(({ width, shift, t }) => (
        <Solid
          key={width}
          {...at}
          width={width}
          shift={shift}
          color={mix(dark, light, t)}
        />
      ))}
      <Solid
        {...at}
        width={BODY}
        color={`url(#wood-snake-grain-${grain}-${shape.grainAngle})`}
      />
      <path d={shape.gloss} fill="#fffdf0" fillOpacity={glossy ? 0.42 : 0.28} />
      {shape.freeEnds.map(({ at: [endX, endY], angle }) => (
        <path
          key={angle}
          transform={`translate(${endX} ${endY}) rotate(${angle})`}
          d={`M${Math.abs(Math.sin((angle * Math.PI) / 180)) < 0.6 ? 15 : 10} 0L26.500-9A28 28 0 0 1 26.500 9Z`}
          fill={mark}
          fillOpacity="0.72"
        />
      ))}
      {children}
      <Digits
        x={x + (shape.numberShift?.[0] ?? 0)}
        y={y + (shape.numberShift?.[1] ?? 0)}
        number={number}
        material={material}
      />
    </>
  );
}

/** 選んでいる数字の前後を囲む輪。節の中を抜いて、胴を全部描いた上に重ねる。 */
function Ring({
  id,
  shape,
  x,
  y,
}: {
  id: string;
  shape: Shape;
  x: number;
  y: number;
}) {
  const at = { shape, x, y, line: "ring" } as const;
  return (
    <>
      <mask
        id={id}
        maskUnits="userSpaceOnUse"
        x={x - 110}
        y={y - 110}
        width="220"
        height="220"
      >
        <Solid {...at} width={BODY + 20} color="#fff" />
        <Solid {...at} width={BODY + 3} color="#000" />
      </mask>
      <g mask={`url(#${id})`}>
        <Solid {...at} width={BODY + 17} color={RING_EDGE} />
        <Solid {...at} width={BODY + 13} color={RING} />
      </g>
    </>
  );
}

const shadows = [
  { grow: 9, opacity: 0.16 },
  { grow: 1, opacity: 0.32 },
];

/** 節のまわりのフェルトと、節の影。下になる胴との間に、必ずすき間が見える。 */
function Around({
  shape,
  x,
  y,
  completed,
}: {
  shape: Shape;
  x: number;
  y: number;
  completed: boolean;
}) {
  const at = { shape, x, y, line: "around" } as const;
  return (
    <>
      <g clipPath={shape.end ? "url(#wood-snake-board)" : undefined}>
        <Solid {...at} width={GAP} color="url(#wood-snake-felt)" />
        {completed && (
          <g className="wood-snake-late">
            <Solid {...at} width={GAP} color="url(#wood-snake-sun)" />
          </g>
        )}
      </g>
      {shadows.map(({ grow, opacity }) => (
        <g key={grow} opacity={opacity}>
          <Solid
            {...at}
            line="shade"
            width={BODY + grow}
            color="#0c1f2b"
            shift={SHADOW_SHIFT}
          />
        </g>
      ))}
    </>
  );
}

function materialOf({
  given,
  separated,
}: Pick<TrialCell, "given" | "separated">): Material {
  return given
    ? separated
      ? "paint-red"
      : "paint"
    : separated
      ? "bare-red"
      : "bare";
}

/** 関節をまたぐ菱形の、`side` の節に入る半分。 */
function Mark({
  from,
  to,
  side,
  color,
  fresh,
}: {
  from: Place;
  to: Place;
  side: "back" | "front";
  color: string;
  fresh: boolean;
}) {
  const along: Point = [to.x - from.x, to.y - from.y];
  // 斜めは関節までが長いので、菱形も伸ばす。
  const reach = Math.hypot(...along) > 101 ? 25 : 17;
  return (
    <g
      transform={`translate(${(from.x + to.x) / 2} ${(from.y + to.y) / 2}) rotate(${angleOf(along)})`}
    >
      <path
        className={fresh ? "wood-snake-mark" : undefined}
        d={
          side === "back"
            ? `M${-reach} 0L0-11.500V11.500Z`
            : `M${reach - 1} 0L0-10.500A31 31 0 0 0 0 10.500Z`
        }
        fill={color}
      />
    </g>
  );
}

/** しっぽの先の2本の塗り帯。 */
function TailBands({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${angle})`}
      d="M-24-15.500Q-33 1-26 15.500M-36-12.500Q-42-2-38 8.500"
      fill="none"
      stroke="#f3e3bd"
      strokeWidth="5"
    />
  );
}

function Face({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      {[-1, 1].map((side) => (
        <g key={side} transform={`scale(1 ${side})`}>
          <ellipse cx="52" cy="6" rx="2.600" ry="1.700" fill="#0a2a21" />
          {/* 目の後ろから頬を通る、蛇の筋 */}
          <path d="M9 38C-8 45-23 41-34 24C-24 35-10 38 8 33Z" fill="#f3e3bd" />
          <g transform="translate(24 32) rotate(-24)">
            <ellipse rx="13" ry="10" fill="#0b2f26" />
            <g clipPath="url(#wood-snake-eye)">
              <ellipse rx="11.500" ry="8.600" fill="#fbf0d4" />
              <circle cx="1.500" r="6.600" fill="#1d120b" />
              <circle
                r="2.300"
                fill="#fff"
                transform={`rotate(24) scale(1 ${side}) rotate(${-angle}) translate(-1 -2.800)`}
              />
              <path
                className="wood-snake-lid"
                d="M-14-12H14V10Q0 13-14 10Z"
                fill="#2b6f5b"
                stroke="#0b2f26"
                strokeWidth="2"
              />
            </g>
          </g>
        </g>
      ))}
    </g>
  );
}

function Tongue({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) translate(55 0)`}>
      <path
        className="wood-snake-tongue"
        d="M0 0H15L23-6M15 0L23 6"
        fill="none"
        stroke="#c9352b"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  );
}

type SnakeSegmentProps = {
  number: number;
  last: number;
  x: number;
  y: number;
  given: boolean;
  previous: Place | null;
  next: Place | null;
  kind: "body" | "head" | "tail";
  material: Material;
  shape: Shape;
  placed: boolean;
  backLinked: boolean;
  frontLinked: boolean;
  completed: boolean;
};

function SnakeSegmentBody({
  number,
  last,
  x,
  y,
  given,
  previous,
  next,
  kind,
  material,
  shape,
  placed,
  backLinked,
  frontLinked,
  completed,
}: SnakeSegmentProps) {
  const { mark } = materials[material];
  const direction = next
    ? unit([next.x - x, next.y - y])
    : previous
      ? unit([x - previous.x, y - previous.y])
      : ([1, 0] as Point);
  const delay = `${CLEAR_RUN_START_MS + (CLEAR_RUN_MS * number) / last}ms`;
  const wave = {
    "--wx": `${-direction[1] * 9}px`,
    "--wy": `${direction[0] * 9}px`,
    animationDelay: delay,
  } as CSSProperties;
  const angle = shape.end?.angle ?? 0;
  return (
    <g className={placed ? "wood-snake-drop" : undefined}>
      <Around shape={shape} x={x} y={y} completed={completed} />
      <g className="wood-snake-wave" style={wave}>
        {kind === "head" && completed && <Tongue x={x} y={y} angle={angle} />}
        <g className={kind === "head" ? "wood-snake-nod" : undefined}>
          <Segment
            shape={shape}
            x={x}
            y={y}
            number={number}
            material={material}
          >
            {completed && (
              <g
                className="wood-snake-polish"
                style={{ animationDelay: delay }}
              >
                <g opacity={given ? 0.2 : 0.25}>
                  <Solid
                    shape={shape}
                    x={x}
                    y={y}
                    width={BODY}
                    color={given ? "#5fc79f" : "#f08a16"}
                  />
                </g>
                <path d={shape.gloss} fill="#fffbe8" fillOpacity="0.72" />
              </g>
            )}
            {previous && (
              <Mark
                from={previous}
                to={{ x, y }}
                side="front"
                color={mark}
                fresh={backLinked}
              />
            )}
            {next && (
              <Mark
                from={{ x, y }}
                to={next}
                side="back"
                color={mark}
                fresh={frontLinked}
              />
            )}
            {kind === "tail" && <TailBands x={x} y={y} angle={angle} />}
            {kind === "head" && <Face x={x} y={y} angle={angle} />}
          </Segment>
        </g>
      </g>
    </g>
  );
}

/** 1手で変わる節だけを描き直す。 */
const SnakeSegment = memo(
  SnakeSegmentBody,
  (before, after) => JSON.stringify(before) === JSON.stringify(after),
);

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
  const last = size * size;
  const extent = size * 100;
  const connected = new Set(
    links.flatMap(({ number, state }) =>
      state === "connected" ? [number] : [],
    ),
  );
  const segments = [...cells.values()]
    .sort((a, b) => a.number - b.number)
    .map((cell) => {
      const { number, x, y } = cell;
      const toward = (other: number): Point | null => {
        const neighbor = cells.get(other);
        return connected.has(Math.min(number, other)) && neighbor
          ? [(neighbor.x - x) / 100, (neighbor.y - y) / 100]
          : null;
      };
      const back = toward(number - 1);
      const front = toward(number + 1);
      const inward = unit([
        Math.sign(Math.round(extent / 2 - x)) || (y === extent / 2 ? 1 : 0),
        Math.sign(Math.round(extent / 2 - y)),
      ]);
      const kind: SnakeSegmentProps["kind"] =
        number === 1 ? "tail" : number === last ? "head" : "body";
      return {
        cell,
        back,
        front,
        kind,
        material: materialOf(cell),
        shape: shapeOf(cell, back, front, kind, inward),
      };
    });

  return (
    <g className={clearing ? "wood-snake-run" : undefined}>
      <style>{css}</style>
      <Defs extent={extent} />
      {completed && (
        <rect
          className="wood-snake-late"
          width={extent}
          height={extent}
          fill="url(#wood-snake-sun)"
        />
      )}
      {emptyCells.map(({ x, y }) => (
        <use
          key={`${x},${y}`}
          href="#wood-snake-empty"
          x={x - 50}
          y={y - 50}
          width={100}
          height={100}
        />
      ))}
      {segments.map(({ cell, back, front, kind, material, shape }) => {
        const place = (other: number) => {
          const neighbor = cells.get(other);
          return neighbor ? { x: neighbor.x, y: neighbor.y } : null;
        };
        return (
          <SnakeSegment
            key={cell.number}
            number={cell.number}
            last={last}
            x={cell.x}
            y={cell.y}
            given={cell.given}
            previous={back && place(cell.number - 1)}
            next={front && place(cell.number + 1)}
            kind={kind}
            material={material}
            shape={shape}
            placed={placedNow.has(cell.number)}
            backLinked={linkedNow.has(cell.number - 1)}
            frontLinked={linkedNow.has(cell.number)}
            completed={completed}
          />
        );
      })}
      {segments
        .filter(({ cell }) => cell.ringed)
        .map(({ cell: { number, x, y }, shape }) => (
          <Ring
            key={number}
            id={`wood-snake-ring-${number}`}
            shape={shape}
            x={x}
            y={y}
          />
        ))}
    </g>
  );
}

// 木目の模様と文字の形は、同じ画面に必ずある盤の図のものを使う。
function Piece({ number, selected }: TrialPieceProps) {
  const shape = shapeOf({ x: 50, y: 50 }, null, null, "body", [1, 0]);
  return (
    <>
      <g opacity="0.34">
        <Solid
          shape={shape}
          x={50}
          y={50}
          width={BODY + 2}
          color="#0c1f2b"
          shift={selected ? [6, 11] : [4, 7]}
        />
      </g>
      <Segment shape={shape} x={50} y={50} number={number} material="bare" />
      {selected && (
        <Ring id="wood-snake-pad-ring" shape={shape} x={50} y={50} />
      )}
    </>
  );
}

const felt = {
  // 緑・白木・フェルトのどれとも明るさが離れる、ほぼ黒。
  "--bead-focus": "#05090d",
  backgroundColor: "#6b8492",
  backgroundImage: `${feltFibers}, linear-gradient(150deg, #7b94a1, #5f7887)`,
};

/** 箱の木の縁。外へ `width` px はみ出す。 */
function boxRim(width: number): string {
  return [
    "inset 0 0 0 1px rgb(38 25 12 / 0.55)",
    "inset 2px 4px 7px rgb(12 26 36 / 0.55)",
    `0 0 0 ${width * 0.3}px #b98a52`,
    `0 0 0 ${width * 0.8}px #e0b77e`,
    `0 0 0 ${width}px #f1d3a2`,
    `0 0 0 ${width + 0.75}px #8d6232`,
    `2px ${width + 4}px ${width * 2}px rgb(70 48 22 / 0.34)`,
  ].join(", ");
}

function Page() {
  return (
    <div
      className="size-full"
      style={{
        backgroundColor: "#ece4d6",
        backgroundImage: `linear-gradient(#ece4d6, rgb(236 228 214 / 0.35) 90px, rgb(236 228 214 / 0.35) calc(100% - 70px), #ece4d6), ${tableGrain}`,
      }}
    />
  );
}

export const world: TrialWorld = {
  id: "wood-snake",
  label: "木のおもちゃの蛇",
  Page,
  boardStyle: {
    ...felt,
    borderRadius: 14,
    boxShadow: boxRim(7),
  } as CSSProperties,
  Figure,
  padStyle: {
    ...felt,
    boxShadow: boxRim(5),
    // 広い画面で、置いた後に空く所のくぼみ。
    "--bead-hollow": "#566f7d",
  } as CSSProperties,
  Piece,
  clearMs: CLEAR_MS,
};
