import { type CSSProperties, memo, useId, useMemo } from "react";

import type {
  TrialCell,
  TrialFigureProps,
  TrialPieceProps,
  TrialWorld,
} from "@/games/number-snake/ui/world-trial/trial-world";

/** うねりが、しっぽから頭へ通り切るまで。 */
const RUN_MS = 1150;
const CLEAR_MS = 2150;

const OUTLINE = "#2a2114";
const INK = "#2b1d12";

const css = `
.grass-snake-pop{animation:grass-snake-pop 270ms cubic-bezier(.3,1.5,.5,1) backwards;transform-box:fill-box;transform-origin:50% 50%}
.grass-snake-part{opacity:0;animation:grass-snake-part 290ms ease-out;transform-box:fill-box;transform-origin:50% 50%}
.grass-snake-rest{opacity:0;animation:grass-snake-rest 270ms linear}
.grass-snake-wave{animation:grass-snake-wave 560ms ease-in-out;transform-box:fill-box;transform-origin:50% 50%}
.grass-snake-gleam{opacity:0;animation:grass-snake-gleam 520ms ease-in-out}
.grass-snake-sun{animation:grass-snake-show 1300ms ease-in backwards}
.grass-snake-lift{animation:grass-snake-lift 520ms ${RUN_MS}ms cubic-bezier(.3,1.4,.5,1)}
.grass-snake-lid{animation:grass-snake-lid 200ms ${RUN_MS + 40}ms ease-out backwards}
.grass-snake-tongue{animation:grass-snake-tongue 560ms ${RUN_MS + 220}ms ease-out backwards}
@keyframes grass-snake-pop{from{transform:scale(.72);opacity:0}45%{opacity:1}}
@keyframes grass-snake-part{0%{transform:scale(.7);opacity:1}100%{transform:scale(1.5);opacity:0}}
@keyframes grass-snake-rest{0%,60%{opacity:1}100%{opacity:0}}
@keyframes grass-snake-wave{50%{transform:scale(1.06)}}
@keyframes grass-snake-gleam{45%{opacity:.75}}
@keyframes grass-snake-show{from{opacity:0}}
@keyframes grass-snake-lift{45%{transform:scale(1.14)}}
@keyframes grass-snake-lid{from{transform:translateY(28px) scaleY(3.33)}}
@keyframes grass-snake-tongue{0%{transform:scaleX(0)}30%{transform:scaleX(1.15)}50%{transform:scaleX(.45)}75%{transform:scaleX(1.1)}}
@media (prefers-reduced-motion:reduce){
.grass-snake-pop,.grass-snake-rest,.grass-snake-part,.grass-snake-wave,.grass-snake-gleam,.grass-snake-sun,.grass-snake-lift,.grass-snake-lid,.grass-snake-tongue{animation:none}}
`;

type Vector = readonly [x: number, y: number];
type Tone = "given" | "placed" | "givenAlert" | "placedAlert";
/** 胴の端。続く胴の境目・丸い端・しっぽ・首。 */
type End = "joint" | "cap" | "tail" | "neck";

const toDegrees = (angle: number) => (angle * 180) / Math.PI;
const round = (value: number) => Math.round(value * 10) / 10;
/** 0以上1未満。同じ場所はいつも同じ値になる。 */
function scatter(seed: number): number {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
}
function unit([x, y]: Vector): Vector {
  const length = Math.hypot(x, y) || 1;
  return [x / length, y / length];
}

/* ---------- 胴 ---------- */

const RADIUS = 32;
/** 丸い端の、数字の中心から先。まっすぐな所と、丸みの所。 */
const CAP_STRAIGHT = 13;

const TAIL_LENGTH = 84;
/** 縁取りの太さ。 */
const EDGE = 3.4;
/** 帯の、数字の中心から片側の長さ。 */
const BAND = 35;
const COLUMN = Math.PI / 6;
const LIGHT: Vector = [-0.5, -0.72];

type Frame = { x: number; y: number; nx: number; ny: number; r: number };

type BodyShape = {
  from: Vector;
  to: Vector;
  fromTangent: Vector;
  toTangent: Vector;
  start: End;
  end: End;
};

function cubic(a: Vector, b: Vector, c: Vector, d: Vector, t: number) {
  const s = 1 - t;
  const at = (i: 0 | 1) =>
    s * s * s * a[i] +
    3 * s * s * t * b[i] +
    3 * s * t * t * c[i] +
    t * t * t * d[i];
  const slope = (i: 0 | 1) =>
    s * s * (b[i] - a[i]) + 2 * s * t * (c[i] - b[i]) + t * t * (d[i] - c[i]);
  return { point: [at(0), at(1)] as Vector, slope: unit([slope(0), slope(1)]) };
}

/** 胴の芯。`s` は数字の中心から次の数字の中心へ向かう長さで、両端の外へも延びる。 */
function getSpine(shape: BodyShape) {
  const { from, to, fromTangent, toTangent, start, end } = shape;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const along = unit([to[0] - from[0], to[1] - from[1]]);
  const reach = (tangent: Vector) =>
    34 * Math.max(0.58, tangent[0] * along[0] + tangent[1] * along[1]);
  const a = reach(fromTangent);
  const b = reach(toTangent);
  const control1: Vector = [
    from[0] + fromTangent[0] * a,
    from[1] + fromTangent[1] * a,
  ];
  const control2: Vector = [to[0] - toTangent[0] * b, to[1] - toTangent[1] * b];
  const getCapRadius = (distance: number) =>
    RADIUS *
    Math.sqrt(
      Math.max(0, 1 - (Math.max(0, distance - CAP_STRAIGHT) / RADIUS) ** 2),
    );

  const getFrame = (s: number): Frame => {
    let point: Vector;
    let slope: Vector;
    let r = RADIUS;
    if (s < 0 && start === "tail") {
      const [dx, dy] = fromTangent;
      const local = (u: number, v: number): Vector => [
        from[0] - dx * u - dy * v,
        from[1] - dy * u + dx * v,
      ];
      const t = Math.min(1, -s / TAIL_LENGTH);
      const curl = cubic(
        local(0, 0),
        local(30, 0),
        local(54, 4),
        local(40, 36),
        t,
      );
      point = curl.point;
      slope = [-curl.slope[0], -curl.slope[1]];
      r = 24.5 * (1 - t) ** 0.8 + 3.5 * Math.sqrt(1 - t);
    } else if (s < 0 || length === 0) {
      point = [from[0] + fromTangent[0] * s, from[1] + fromTangent[1] * s];
      slope = fromTangent;
      r = getCapRadius(Math.abs(s));
    } else if (s > length) {
      const over = s - length;
      point = [to[0] + toTangent[0] * over, to[1] + toTangent[1] * over];
      slope = toTangent;
      r = getCapRadius(over);
    } else {
      const t = s / length;
      const curve = cubic(from, control1, control2, to, t);
      point = curve.point;
      slope = curve.slope;
    }
    if (s >= 0 && start === "tail") {
      r = Math.min(r, RADIUS - 4 * Math.max(0, 1 - s / 40) ** 2);
    }
    if (end === "neck") {
      const near = Math.max(0, 1 - Math.abs(length - s) / 60);
      r *= 1 - 0.3 * near * (2 - near);
    }
    return { x: point[0], y: point[1], nx: -slope[1], ny: slope[0], r };
  };
  return { length, getFrame };
}

function place({ x, y, nx, ny, r }: Frame, angle: number, extra = 0): string {
  const u = Math.sin(angle) * (r + extra);
  return `${round(x + nx * u)} ${round(y + ny * u)}`;
}

/** 光の当たる向き。胴を円柱とみて、いちばん明るい筋の角度を返す。 */
function getLitAngle({ nx, ny }: Frame): number {
  return Math.atan2(nx * LIGHT[0] + ny * LIGHT[1], 0.72);
}

const clampAngle = (angle: number) =>
  Math.max(-Math.PI / 2, Math.min(Math.PI / 2, angle));

/** 続く胴との間に、地が透けて見えないように重ねる長さ。 */
const LAP = 1.5;

/** 胴の芯と、縁を引くために芯に沿って並べた点。 */
function getTrack(shape: BodyShape) {
  const spine = getSpine(shape);
  const stops = getStops(shape, spine.length);
  return { shape, ...spine, stops, frames: stops.map(spine.getFrame) };
}
type Track = ReturnType<typeof getTrack>;

function getStops({ start, end }: BodyShape, length: number): number[] {
  const stops: number[] = [];
  const dome = [90, 85, 78, 70, 62, 54, 46, 38, 30, 22, 14, 7].map(
    (degrees) => CAP_STRAIGHT + RADIUS * Math.sin((degrees * Math.PI) / 180),
  );
  if (start === "cap") {
    stops.push(...dome.map((distance) => -distance), -CAP_STRAIGHT);
  } else if (start === "tail") {
    for (let s = -TAIL_LENGTH; s < 0; s += s < -70 ? 2 : 4) {
      stops.push(s);
    }
  }
  const count = Math.round(length / 4);
  for (let index = 0; index <= count; index += 1) {
    stops.push(count === 0 ? 0 : (length * index) / count);
  }
  if (end === "joint") {
    stops.push(length + LAP);
  } else if (end === "cap") {
    stops.push(
      length + CAP_STRAIGHT,
      ...dome.map((distance) => length + distance).reverse(),
    );
  }
  return stops;
}

function getBodyPaths({ shape, fromTone, toTone, over }: BodyLook) {
  const track = getTrack(shape);
  const { length, getFrame, stops, frames } = track;
  const first = stops[0] ?? 0;
  const last = stops.at(-1) ?? 0;
  const ribbon = (
    left: (frame: Frame) => number,
    right: (frame: Frame) => number,
  ) =>
    `M${[
      ...frames.map((frame) => place(frame, left(frame))),
      ...frames.map((frame) => place(frame, right(frame))).reverse(),
    ].join("L")}Z`;
  const edge = () => Math.PI / 2;
  const back = () => -Math.PI / 2;
  const lit = (offset: number) => (frame: Frame) =>
    clampAngle(getLitAngle(frame) + offset);

  // うろこ。1つの胴の区切りに偶数の列を入れ、隣の区切りと互い違いを続ける。
  const rows = length === 0 ? 1 : 2 * Math.round(length / 25);
  const step = length === 0 ? 12.5 : length / rows;
  const scales: Record<string, string> = {};
  // 両端とも最初からの数字なら、間も外れない胴なので、明るい色を見せない。
  const fixed = length > 0 && isGiven(fromTone) && isGiven(toTone);
  let gloss = "";
  for (let row = Math.ceil(first / step); row * step <= last; row += 1) {
    const s = row * step;
    const frame = getFrame(s);
    if (frame.r < 3) {
      continue;
    }
    const litAngle = getLitAngle(frame);
    const nearFrom = s < length / 2 || length === 0;
    const distance = Math.abs(nearFrom ? s : s - length);
    const tone = nearFrom ? fromTone : toTone;
    const shift = row % 2 === 0 ? 0 : 0.5;
    for (let column = -3; column <= 3; column += 1) {
      const angle = (column + shift) * COLUMN;
      if (Math.abs(angle) > 1.5) {
        continue;
      }
      const scale = (size: number, slide = 0) =>
        `M${place(getFrame(s - step * size), angle + slide)}L${place(frame, clampAngle(angle + slide + COLUMN * 0.5 * size))}L${place(getFrame(s + step * size), angle + slide)}L${place(frame, clampAngle(angle + slide - COLUMN * 0.5 * size))}Z`;
      const kind =
        fixed && s > 0 && s < length && distance >= BAND
          ? FIXED_SCALE
          : getScaleKind(tone, distance, Math.abs(angle));
      scales[kind] = (scales[kind] ?? "") + scale(0.7);
      if (Math.abs(angle - litAngle) < COLUMN * 0.62) {
        gloss += scale(0.34, 0.03);
      }
    }
  }
  return {
    // 下の体と地に落ちる影。続く胴との境目へ向かって消える。
    contact: (over ? OVER_SHADOWS : SHADOWS).map(([spread, opacity]) => ({
      opacity,
      d: getOutline(track, (s) => EDGE + spread * getRise(shape, length, s)),
    })),
    cut: getCut(shape),
    crease: getCrease(track),
    rim: getRim(track, (s) =>
      over ? EDGE + 2.2 * getRise(shape, length, s) : EDGE,
    ),
    base: ribbon(back, edge),
    shade: [1.05, 1.3, 1.55, 1.85].map(
      (offset) => ribbon(back, lit(-offset)) + ribbon(lit(offset), edge),
    ),
    sheen: [0.62, 0.44, 0.27, 0.12].map((offset) =>
      ribbon(lit(-offset), lit(offset)),
    ),
    // 影の側の縁に回り込む光。濃い胴どうしが接しても、丸みで分かれて見える。
    bounce: ribbon(
      (frame) => (getLitAngle(frame) > 0 ? -1.42 : 1.1),
      (frame) => (getLitAngle(frame) > 0 ? -1.1 : 1.42),
    ),
    scales: Object.entries(scales),
    gloss,
  };
}

/** 続く胴との境目で0、離れた所で1。 */
function getRise({ start, end }: BodyShape, length: number, s: number) {
  const fromStart = start === "joint" ? s / 42 : 1;
  const fromEnd = end === "cap" ? 1 : (length - s) / 42;
  const rise = Math.max(0, Math.min(1, fromStart, fromEnd));
  return rise * rise * (3 - 2 * rise);
}

/** 胴を `extra` だけ太らせた点。丸い端では、横と同じ太さだけ前へも延ばす。 */
function getWideFrames(
  { shape, length, getFrame, stops, frames }: Track,
  extra: (s: number) => number,
) {
  return frames.map((frame, index): Frame => {
    const s = stops[index] ?? 0;
    const spread = (RADIUS + extra(s)) / RADIUS;
    if (shape.start === "cap" && s < -CAP_STRAIGHT) {
      const reach = -CAP_STRAIGHT + (s + CAP_STRAIGHT) * spread;
      return { ...getFrame(reach), r: frame.r * spread };
    }
    if (shape.end === "cap" && s > length + CAP_STRAIGHT) {
      const from = length + CAP_STRAIGHT;
      return { ...getFrame(from + (s - from) * spread), r: frame.r * spread };
    }
    return { ...frame, r: frame.r + extra(s) };
  });
}

function getOutline(track: Track, extra: (s: number) => number): string {
  const frames = getWideFrames(track, extra);
  const left = frames.map((frame) => place(frame, -Math.PI / 2));
  const right = frames.map((frame) => place(frame, Math.PI / 2)).reverse();
  return `M${[...left, ...right].join("L")}Z`;
}

/** うろこの上から引く、両側の縁。 */
function getRim(track: Track, extra: (s: number) => number): string {
  const outers = getWideFrames(track, extra);
  return [-Math.PI / 2, Math.PI / 2]
    .map((side) => {
      const outer = outers.map((frame) => place(frame, side));
      const inner = track.frames.map((frame) => place(frame, side)).reverse();
      return `M${[...outer, ...inner].join("L")}Z`;
    })
    .join("");
}

/**
 * 続く胴との境目で切る形。鋭く折れる所で、隣の胴の側へ裏返ってはみ出す分を落とし、
 * 折り目を1本の線にそろえる。境目が無い胴は切らない。
 */
function getCut({ from, to, fromTangent, toTangent, start, end }: BodyShape) {
  if (start !== "joint" && end !== "joint") {
    return null;
  }
  let area: Vector[] = [
    [from[0] - 300, from[1] - 300],
    [from[0] + 300, from[1] - 300],
    [from[0] + 300, from[1] + 300],
    [from[0] - 300, from[1] + 300],
  ];
  const keep = (depth: (point: Vector) => number) => {
    area = area.flatMap((point, index) => {
      const next = area[(index + 1) % area.length] ?? point;
      const [a, b] = [depth(point), depth(next)];
      const t = a / (a - b);
      const crossing: Vector = [
        point[0] + (next[0] - point[0]) * t,
        point[1] + (next[1] - point[1]) * t,
      ];
      return [...(a >= 0 ? [point] : []), ...(a * b < 0 ? [crossing] : [])];
    });
  };
  if (start === "joint") {
    keep(
      ([x, y]) =>
        (x - from[0]) * fromTangent[0] + (y - from[1]) * fromTangent[1],
    );
  }
  if (end === "joint") {
    keep(
      ([x, y]) => LAP - (x - to[0]) * toTangent[0] - (y - to[1]) * toTangent[1],
    );
  }
  return `M${area.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}Z`;
}

/** 鋭く折れる所の、折れた内側から数字へ向かって細る折り目。 */
function getCrease({ shape, frames, stops }: Track): string {
  if (shape.start !== "joint") {
    return "";
  }
  const { from, fromTangent } = shape;
  const [nx, ny] = [-fromTangent[1], fromTangent[0]];
  for (const side of [-1, 1]) {
    let folded = false;
    for (const [index, { x, y, nx: ax, ny: ay, r }] of frames.entries()) {
      const dx = x + ax * r * side - from[0];
      const dy = y + ay * r * side - from[1];
      const ahead = dx * fromTangent[0] + dy * fromTangent[1];
      if (ahead < -0.5) {
        folded = true;
      } else if (folded && ahead >= 0 && (stops[index] ?? 0) > 0) {
        const reach = (dx * nx + dy * ny) * side + 3;
        const at = (along: number, across: number) =>
          `${round(from[0] + nx * side * along + fromTangent[0] * across)} ${round(from[1] + ny * side * along + fromTangent[1] * across)}`;
        const thin = Math.min(48, reach - 4);
        return `M${at(reach, -2.4)}L${at(thin, -1.7)}L${at(22, 0)}L${at(thin, 1.7)}L${at(reach, 2.4)}Z`;
      }
    }
  }
  return "";
}

const isGiven = (tone: Tone) => tone === "given" || tone === "givenAlert";
const FIXED_SCALE = "#7c5444";
/** 影の広がりと濃さ。ほかの胴をまたぐ所では、広く濃く落とす。 */
const SHADOWS = [
  [10, 0.13],
  [4.5, 0.3],
] as const;
const OVER_SHADOWS = [
  [26, 0.15],
  [18, 0.2],
  [10, 0.26],
  [4.5, 0.3],
] as const;

/** うろこの色。見えている数字は濃い帯、置いた数字は明るい腹で、間は蜂蜜色の横縞。 */
function getScaleKind(tone: Tone, distance: number, side: number): string {
  if (tone === "given" || tone === "givenAlert") {
    if (distance < BAND) {
      return tone === "given" ? "#3a2c33" : "#b3121c";
    }
    return "#f3dfa9";
  }
  if (tone === "placedAlert") {
    return distance < 33 && side < 1.3 ? "#ffe9e1" : "#dd3527";
  }
  if (distance > 41) {
    return "#d99a45";
  }
  return side > 1 ? "#e9bd6c" : "#f8e9c0";
}

const baseColors: Record<Tone, string> = {
  given: "#4b3020",
  placed: "#c7974f",
  givenAlert: "#5f0810",
  placedAlert: "#a3231c",
};

type BodyLook = {
  shape: BodyShape;
  fromTone: Tone;
  toTone: Tone;

  /** 斜めに、ほかの胴の上をまたぐか。 */
  over: boolean;
};

function BodyDrawing(look: BodyLook) {
  const id = `grass-snake-cut-${useId()}`;
  const paths = getBodyPaths(look);
  const { fromTone, toTone } = look;
  const gap =
    isGiven(fromTone) && isGiven(toTone)
      ? baseColors.given
      : fromTone === toTone
        ? baseColors[fromTone]
        : baseColors.placed;
  return (
    <>
      {paths.contact.map(({ d, opacity }) => (
        <path key={opacity} d={d} fill="#17150a" opacity={opacity} />
      ))}
      {paths.cut && (
        <clipPath id={id}>
          <path d={paths.cut} />
        </clipPath>
      )}
      <g clipPath={paths.cut ? `url(#${id})` : undefined}>
        <path d={paths.base} fill={gap} />
        {paths.scales.map(([color, d]) => (
          <path
            key={color}
            d={d}
            fill={color}
            stroke={color}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        ))}
        {paths.shade.map((d) => (
          <path key={d} d={d} fill="#5c2606" opacity=".15" />
        ))}
        {paths.sheen.map((d) => (
          <path key={d} d={d} fill="#fff" opacity=".075" />
        ))}
        <path d={paths.bounce} fill="#ffe2b4" opacity=".26" />
        <path d={paths.gloss} fill="#fff" opacity=".5" />
        <path d={paths.rim} fill={OUTLINE} />
      </g>
      <path d={paths.crease} fill={OUTLINE} />
    </>
  );
}

/** 完成のとき、胴の上を通る光。 */
function Gleam({ shape, delayMs }: { shape: BodyShape; delayMs: number }) {
  const { frames } = getTrack(shape);
  const line = (offset: number) =>
    frames.map((frame) =>
      place(frame, clampAngle(getLitAngle(frame) + offset)),
    );
  return (
    <path
      d={`M${[...line(-0.85), ...line(0.85).reverse()].join("L")}Z`}
      fill="#fff6c0"
      className="grass-snake-gleam"
      style={{ animationDelay: `${delayMs}ms` }}
    />
  );
}

/** 形も色も同じ胴は、うろこを計算し直さない。 */
function isSame(before: object, after: object): boolean {
  return JSON.stringify(before) === JSON.stringify(after);
}

const Body = memo(BodyDrawing, isSame);

/* ---------- 頭 ---------- */

const HEAD =
  "M-36-23C-24-26-20-41-2-43 20-45 40-34 50-19 57-8 57 8 50 19 40 34 20 45-2 43-20 41-24 26-36 23-41 10-41-10-36-23Z";
const CROWN =
  "M-36-20C-26-22-20-31-4-31 14-31 27-24 31-14 34-5 34 5 31 14 27 24 14 31-4 31-20 31-26 22-36 20-41 8-41-8-36-20Z";

/** 真上から見た頭。右を向いた形を回して使い、光だけは回さない。 */
function Head({
  cell: { x, y, separated, ringed },
  direction,
  awake,
  clearing,
}: {
  cell: TrialCell;
  direction: Vector;
  awake: boolean;
  clearing: boolean;
}) {
  const angle = round(toDegrees(Math.atan2(direction[1], direction[0])));
  const moving = (name: string) => (clearing ? name : undefined);
  return (
    <g transform={`translate(${x} ${y})`}>
      <radialGradient
        id="grass-snake-headlight"
        gradientUnits="userSpaceOnUse"
        gradientTransform={`rotate(${-angle})`}
        cx="-15"
        cy="-22"
        r="78"
      >
        <stop offset="0" stopColor="#fff" stopOpacity=".34" />
        <stop offset=".4" stopColor="#fff" stopOpacity="0" />
        <stop offset=".62" stopColor="#5a2c08" stopOpacity=".06" />
        <stop offset="1" stopColor="#4a2006" stopOpacity=".6" />
      </radialGradient>
      <g className={moving("grass-snake-lift")}>
        {ringed && (
          <g transform={`rotate(${angle})`} strokeLinejoin="round">
            <path d={HEAD} stroke="#1f3510" strokeWidth="24" />
            <path d={HEAD} stroke="#fff6a6" strokeWidth="19" />
          </g>
        )}
        <path
          d={HEAD}
          transform={`translate(5 9) rotate(${angle})`}
          fill="#16200a"
          opacity=".4"
        />
        <g transform={`rotate(${angle})`}>
          {awake && (
            <g className={moving("grass-snake-tongue")}>
              <path
                d="M48 0H64M63 0Q69-1 74-8M63 0Q69 1 74 8"
                fill="none"
                stroke="#c8323a"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            </g>
          )}
          <path
            d={HEAD}
            fill={separated ? "#f0705c" : "#f3d894"}
            stroke={OUTLINE}
            strokeWidth="6.8"
            paintOrder="stroke"
          />
          <path d={CROWN} fill={separated ? "#b3121c" : "#3a2c33"} />
          <path
            d="M47-8.500q3-1.500 4 1M47 8.500q3 1.500 4-1"
            fill="none"
            stroke="#6b4520"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d={HEAD} fill="url(#grass-snake-headlight)" />
          {[-1, 1].map((side) => (
            <g
              key={side}
              transform={`translate(27 ${side * 31}) scale(1 ${side})`}
            >
              <circle r="13" fill={OUTLINE} />
              <circle r="10.500" fill="#f2b22a" />
              <circle r="7.800" cy=".5" fill="#1d1208" />
              <circle
                r="3"
                transform={`scale(1 ${side}) rotate(${-angle}) translate(-3 -3.500)`}
                fill="#fff"
              />
              <g
                transform={`scale(1 ${side}) rotate(${-angle})${awake ? " translate(0 -8.400) scale(1 .3)" : ""}`}
              >
                <path
                  d="M-11.500-1.500A11.500 11.500 0 0 1 11.500-1.500Q0 2-11.500-1.500Z"
                  className={moving("grass-snake-lid")}
                  fill={separated ? "#e2604d" : "#e6bd76"}
                  stroke={OUTLINE}
                  strokeWidth="2"
                />
              </g>
            </g>
          ))}
        </g>
      </g>
    </g>
  );
}

/* ---------- 数字と印 ---------- */

const textColors: Record<Tone, [fill: string, edge: string]> = {
  given: ["#fff3d2", "#2a1c22"],
  placed: [INK, "#fcf1d0"],
  givenAlert: ["#fff", "#8c0b14"],
  placedAlert: ["#b00d16", "#fff1ea"],
};

function getTone({ given, separated }: TrialCell): Tone {
  if (given) {
    return separated ? "givenAlert" : "given";
  }
  return separated ? "placedAlert" : "placed";
}

function Mark({ number, tone }: { number: number; tone: Tone }) {
  const [fill, edge] = textColors[tone];
  return (
    <text
      dy=".355em"
      fontSize={47}
      fontWeight={700}
      letterSpacing="-1"
      textAnchor="middle"
      fill={fill}
      stroke={edge}
      strokeWidth="6.500"
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {number}
    </text>
  );
}

/* ---------- 草むら ---------- */

/** 根もとから先へ細くなる草の葉。 */
function getBlade(x: number, y: number, dx: number, dy: number, w: number) {
  return `M${round(x - w)} ${round(y)}Q${round(x - w + dx * 0.15)} ${round(y + dy * 0.6)} ${round(x + dx)} ${round(y + dy)}Q${round(x + w + dx * 0.35)} ${round(y + dy * 0.45)} ${round(x + w)} ${round(y)}Q${round(x)} ${round(y + w * 1.3)} ${round(x - w)} ${round(y)}Z`;
}

/** 1枚の地の模様。`count` 枚の葉を、継ぎ目で切れないように並べる。 */
function getSward(seed: number, count: number, tile: number, height: number) {
  let d = "";
  for (let index = 0; index < count; index += 1) {
    const at = (step: number) => scatter(seed + index * 7.3 + step * 1.9);
    const x = at(0) * tile;
    const y = at(1) * tile;
    const dx = (at(2) - 0.5) * height * 1.3;
    const dy = -height * (0.6 + at(3) * 0.6);
    for (const shiftX of [0, x < tile / 2 ? tile : -tile]) {
      for (const shiftY of [0, y < tile / 2 ? tile : -tile]) {
        d += getBlade(x + shiftX, y + shiftY, dx, dy, 2.6);
      }
    }
  }
  return d;
}

const LEAF = "M-20 2C-12-12 8-13 22-1 8 11-10 13-20 2Z";
const LEAF_VEIN = "M-26 4Q-2-2 18-1M-6 1L-1-6M4 0L9-6M-4 1L2 7M6 0L11 5";

/** 茂みの葉。奥から手前へ、暗い色から明るい色へ重ねる。 */
const tufts = [0, 1, 2, 3].map((variant) =>
  ["#5f7f3a", "#86a84f", "#b4cd74"].map((color, layer) => {
    const count = [7, 6, 4][layer] ?? 0;
    let d = "";
    for (let index = 0; index < count; index += 1) {
      const lean = (index - (count - 1) / 2) / (count / 2);
      const at = scatter(variant * 31 + layer * 9 + index);
      d += getBlade(
        lean * 19 + (at - 0.5) * 6,
        25 + layer * 2 - Math.abs(lean) * 5,
        lean * 25 + (at - 0.5) * 8,
        -(58 - layer * 10) * (1 - Math.abs(lean) * 0.35) * (0.8 + at * 0.35),
        4.2,
      );
    }
    return { color, d };
  }),
);
const SPRIG = [-9, -4, 1, 6, 10]
  .map((x, index) =>
    getBlade(x, 9, (index - 2) * 4.5, -[15, 22, 19, 23, 14][index]!, 2.8),
  )
  .join("");

function DefsDrawing() {
  return (
    <defs>
      <pattern
        id="grass-snake-sward"
        width="400"
        height="400"
        patternUnits="userSpaceOnUse"
      >
        <rect width="400" height="400" fill="#58713a" />
        <path d={getSward(3, 90, 400, 34)} fill="#4a6230" />
        <path d={getSward(57, 80, 400, 30)} fill="#678344" />
        <path d={getSward(91, 34, 400, 26)} fill="#7a964f" />
      </pattern>
      <radialGradient id="grass-snake-hollow">
        <stop offset="0" stopColor="#1f2c10" stopOpacity=".62" />
        <stop offset="1" stopColor="#1f2c10" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="grass-snake-sunlight" cx=".3" cy=".1" r="1.1">
        <stop offset="0" stopColor="#fbffb0" stopOpacity=".62" />
        <stop offset="1" stopColor="#c9dd62" stopOpacity=".34" />
      </radialGradient>
      {tufts.map((layers, variant) => (
        <symbol
          // biome-ignore lint/suspicious/noArrayIndexKey: 茂みの形は決まった並び
          key={variant}
          id={`grass-snake-tuft-${variant}`}
          overflow="visible"
        >
          <ellipse
            cx="1"
            cy="22"
            rx="44"
            ry="22"
            fill="url(#grass-snake-hollow)"
          />
          {layers.map(({ color, d }) => (
            <path key={color} d={d} fill={color} />
          ))}
        </symbol>
      ))}
      <symbol id="grass-snake-leaf" overflow="visible">
        <path d={LEAF} transform="translate(2 4)" fill="#2c3a18" opacity=".5" />
        <path d={LEAF} fill="currentColor" />
        <path
          d={LEAF_VEIN}
          fill="none"
          stroke="#5f3b1a"
          strokeWidth="1.600"
          opacity=".7"
        />
      </symbol>
      <symbol id="grass-snake-sprig" overflow="visible">
        <path d={SPRIG} fill="#8fb054" stroke="#48602c" strokeWidth="1.800" />
      </symbol>
    </defs>
  );
}

const Defs = memo(DefsDrawing);

const leafColors = ["#b0713a", "#cfa355", "#96602f", "#c08f49"];

/** 盤の地。落ち葉はマスの角にだけ散らし、ふちは草で囲む。 */
function GroundDrawing({ size }: { size: number }) {
  const width = size * 100;
  const fringe = Array.from({ length: size * 9 }, (_, index) => {
    const at = (index / (size * 9)) * (width - 40) + 22;
    const height = 12 + scatter(index + 70) * 12;
    return {
      top: getBlade(at, 4, (scatter(index + 0.4) - 0.5) * 16, -height, 2.8),
      side: getBlade(width - 5, at, 9 + height * 0.4, -height, 2.6),
    };
  });
  const side = fringe.map((blade) => blade.side).join("");
  const corners = Array.from({ length: (size - 1) ** 2 }, (_, index) => ({
    column: (index % (size - 1)) + 1,
    row: Math.floor(index / (size - 1)) + 1,
  })).filter(({ row, column }) => (row * 2 + column * 3) % 5 < 2);
  return (
    <>
      <g fill="#5f7b3c">
        <path d={fringe.map((blade) => blade.top).join("")} />
        <path d={side} />
        <path d={side} transform={`translate(${width} 0) scale(-1 1)`} />
      </g>
      <rect
        width={width}
        height={width}
        rx={size * 5}
        fill="url(#grass-snake-sward)"
      />
      {corners.map(({ row, column }) => {
        const seed = row * 13 + column * 5;
        return (
          <use
            key={seed}
            href="#grass-snake-leaf"
            color={leafColors[(row + column * 3) % 4]}
            transform={`translate(${column * 100 + round(scatter(seed) * 12 - 6)} ${row * 100 + round(scatter(seed + 9) * 12 - 6)}) rotate(${Math.round(scatter(seed + 4) * 360)}) scale(1.150)`}
          />
        );
      })}
    </>
  );
}

const Ground = memo(GroundDrawing);

/* ---------- 盤 ---------- */

type BodyPiece = BodyLook & {
  number: number;
  tips: Vector[];
};

/** 胴を、続く2つの数字の間ごとに分ける。後の数字ほど上に重なる。 */
function listBodyPieces({
  size,
  cells,
  strands,
}: Pick<TrialFigureProps, "size" | "cells" | "strands">): BodyPiece[] {
  const last = size * size;
  const pieces = strands.flatMap(({ from, to }) => {
    const nodes: { at: Vector; tone: Tone }[] = [];
    for (let number = from; number <= to; number += 1) {
      const cell = cells.get(number);
      if (cell) {
        nodes.push({ at: [cell.x, cell.y], tone: getTone(cell) });
      }
    }
    const step = (index: number): Vector | null => {
      const a = nodes[index]?.at;
      const b = nodes[index + 1]?.at;
      return a && b ? unit([b[0] - a[0], b[1] - a[1]]) : null;
    };
    const getTangent = (index: number): Vector => {
      const before = step(index - 1);
      const after = step(index);
      if (before && after) {
        return unit([before[0] + after[0], before[1] + after[1]]);
      }
      const [x, y] = nodes[index]?.at ?? [0, 0];
      if (from === 1 || to === last) {
        const inward: Vector = [size * 50 - x, size * 50 - y];
        return (
          before ??
          after ??
          unit(x === size * 50 && y === size * 50 ? [1, 0] : inward)
        );
      }
      const tilt = ((scatter(x * 0.31 + y * 0.17) - 0.5) * Math.PI) / 4;
      return before ?? after ?? [Math.cos(tilt), Math.sin(tilt)];
    };
    return Array.from({ length: Math.max(1, nodes.length - 1) }, (_, index) => {
      const a = nodes[index] as (typeof nodes)[number];
      const b = nodes[index + 1] ?? a;
      const fromTangent = getTangent(index);
      const toTangent = nodes[index + 1] ? getTangent(index + 1) : fromTangent;
      const start: End = index > 0 ? "joint" : from === 1 ? "tail" : "cap";
      const end: End =
        b !== nodes.at(-1) ? "joint" : to === last ? "neck" : "cap";
      const tips: Vector[] = [];
      if (start === "cap") {
        tips.push([
          a.at[0] - fromTangent[0] * 44,
          a.at[1] - fromTangent[1] * 44,
        ]);
      }
      if (end === "cap") {
        tips.push([b.at[0] + toTangent[0] * 44, b.at[1] + toTangent[1] * 44]);
      }
      return {
        number: from + index,
        shape: { from: a.at, to: b.at, fromTangent, toTangent, start, end },
        fromTone: a.tone,
        toTone: b.tone,
        tips,
      };
    });
  });
  const crossed = new Set<string>();
  return pieces.map((piece) => {
    const { from, to } = piece.shape;
    const middle = `${from[0] + to[0]}:${from[1] + to[1]}`;
    const over = from !== to && crossed.has(middle);
    crossed.add(middle);
    return { ...piece, over };
  });
}

function Figure(props: TrialFigureProps) {
  const { size, cells, emptyCells, strands, placedNow, linkedNow } = props;
  const { completed, clearing } = props;
  const last = size * size;
  const pieces = useMemo(
    () => listBodyPieces({ size, cells, strands }),
    [size, cells, strands],
  );
  // つながる前の胴。新しい胴が現れ切るまで下に残し、前からある体を消さない。
  const resting = useMemo(() => {
    const before = strands.flatMap(({ from, to }) => {
      const parts: { from: number; to: number }[] = [];
      for (let number = from; number <= to; number += 1) {
        const part = parts.at(-1);
        if (placedNow.has(number)) {
          continue;
        }
        if (part?.to === number - 1 && !linkedNow.has(number - 1)) {
          part.to = number;
        } else {
          parts.push({ from: number, to: number });
        }
      }
      return parts;
    });
    const now = new Set(pieces.map(({ shape }) => JSON.stringify(shape)));
    return linkedNow.size === 0
      ? []
      : listBodyPieces({ size, cells, strands: before }).filter(
          ({ shape }) => !now.has(JSON.stringify(shape)),
        );
  }, [size, cells, strands, pieces, placedNow, linkedNow]);
  const head = cells.get(last);
  const headDirection = pieces.at(-1)?.shape.toTangent ?? [1, 0];
  const isFresh = (number: number, { from, to }: BodyShape) =>
    !completed &&
    (linkedNow.has(number) || (from === to && placedNow.has(number)));
  const getArrivalMs = (number: number) =>
    Math.round(((number - 1) / last) * RUN_MS);
  return (
    <>
      <style>{css}</style>
      <Defs />
      <Ground size={size} />
      {completed && (
        <rect
          width={size * 100}
          height={size * 100}
          rx={size * 5}
          fill="url(#grass-snake-sunlight)"
          className={clearing ? "grass-snake-sun" : undefined}
        />
      )}
      {emptyCells.map(({ row, column, x, y }) => (
        <use
          key={`${row}:${column}`}
          href={`#grass-snake-tuft-${(row * 3 + column * 6 + row * column) % 4}`}
          x={x}
          y={y}
        />
      ))}
      <g transform="translate(5 9)" opacity=".42">
        {pieces.map(({ number, shape }) => (
          <g
            key={number}
            className={isFresh(number, shape) ? "grass-snake-pop" : undefined}
          >
            <BodyShadow shape={shape} />
          </g>
        ))}
      </g>
      {!completed &&
        resting.map(({ number, tips: _tips, ...look }) => (
          <g
            key={`${number}:${[...linkedNow].join()}`}
            className="grass-snake-rest"
          >
            <Body {...look} />
          </g>
        ))}
      {pieces.map(({ number, tips, ...look }) => {
        const { shape } = look;

        return (
          <g
            key={number}
            className={
              clearing
                ? "grass-snake-wave"
                : isFresh(number, shape)
                  ? "grass-snake-pop"
                  : undefined
            }
            style={
              clearing
                ? { animationDelay: `${getArrivalMs(number)}ms` }
                : undefined
            }
          >
            <Body {...look} />
            {clearing && <Gleam shape={shape} delayMs={getArrivalMs(number)} />}
            {tips.map(([x, y]) => (
              <use key={`${x}:${y}`} href="#grass-snake-sprig" x={x} y={y} />
            ))}
          </g>
        );
      })}
      {head && (
        <Head
          cell={head}
          direction={headDirection}
          awake={completed}
          clearing={clearing}
        />
      )}
      {[...cells.values()].map((cell) => {
        const { number, x, y, ringed } = cell;
        const back = number === last ? 7 : 0;
        return (
          <g key={number} transform={`translate(${x} ${y})`}>
            {ringed && number !== last && <Ring />}
            {placedNow.has(number) && !completed && (
              <path d={BURST} fill="#c3d984" className="grass-snake-part" />
            )}
            <g
              transform={`translate(${round(-headDirection[0] * back)} ${round(-headDirection[1] * back)})`}
            >
              <Mark number={number} tone={getTone(cell)} />
            </g>
          </g>
        );
      })}
    </>
  );
}

function BodyShadowDrawing({ shape }: { shape: BodyShape }) {
  return <path d={getOutline(getTrack(shape), () => EDGE)} fill="#141d08" />;
}

const BodyShadow = memo(BodyShadowDrawing, isSame);

/** 数字を置いた所から、四方へ分かれる草の葉。 */
const BURST = Array.from({ length: 9 }, (_, index) => {
  const angle = (index * Math.PI * 2) / 9 + 0.2;
  const [x, y] = [Math.cos(angle), Math.sin(angle)];
  return getBlade(x * 34, y * 34, x * 20, y * 20, 3.4);
}).join("");

function Ring() {
  return (
    <g fill="none">
      <circle r="44" stroke="#1f3510" strokeWidth="11" />
      <circle r="44" stroke="#fff6a6" strokeWidth="6" />
    </g>
  );
}

/** キーボードの居場所の枠。草・濃い胴・明るい胴のどれでも見えるよう、白の内側に濃い線を重ねる。 */
const FOCUS_RING = "#fff, inset 0 0 0 6px #14290a";

const pieceShape: BodyShape = {
  from: [50, 50],
  to: [50, 50],
  fromTangent: [1, 0],
  toTangent: [1, 0],
  start: "cap",
  end: "cap",
};

function Piece({ number, selected }: TrialPieceProps) {
  return (
    <>
      {selected && (
        <rect x="-11" y="2" width="122" height="96" rx="48" fill="#17240b" />
      )}
      <g transform="translate(4 7)" opacity=".4">
        <BodyShadow shape={pieceShape} />
      </g>
      <Body shape={pieceShape} fromTone="placed" toTone="placed" over={false} />
      {selected && (
        <rect
          x="-4"
          y="9"
          width="108"
          height="82"
          rx="41"
          fill="none"
          stroke="#ffd52e"
          strokeWidth="7"
        />
      )}
      <g transform="translate(50 50)">
        <Mark number={number} tone="placed" />
      </g>
    </>
  );
}

/** 盤のまわりの、朝の明るい草地。 */
function Page() {
  return (
    <svg aria-hidden="true" className="size-full">
      <defs>
        <linearGradient id="grass-snake-morning" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eef0d8" />
          <stop offset="1" stopColor="#cfdaa6" />
        </linearGradient>
        <pattern
          id="grass-snake-meadow"
          width="220"
          height="220"
          patternUnits="userSpaceOnUse"
        >
          <path d={getSward(11, 42, 220, 20)} fill="#b9c98a" opacity=".45" />
          <path d={getSward(29, 24, 220, 18)} fill="#f6f7de" opacity=".6" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#grass-snake-morning)" />
      <rect width="100%" height="100%" fill="url(#grass-snake-meadow)" />
    </svg>
  );
}

export const world: TrialWorld = {
  id: "grass-snake",
  label: "草むらの蛇",
  Page,
  boardStyle: {
    "--bead-focus": FOCUS_RING,
    backgroundColor: "#58713a",
    boxShadow: "0 3px 8px rgb(50 60 20 / 0.4)",
  } as CSSProperties,
  Figure,
  padStyle: {
    "--bead-hollow": "#46592c",
    "--bead-focus": FOCUS_RING,
    backgroundImage: "linear-gradient(#4f6634, #6a8447)",
    boxShadow: "0 0 0 2px #45592c, inset 0 3px 6px rgb(25 35 10 / 0.55)",
  } as CSSProperties,
  Piece,
  clearMs: CLEAR_MS,
};
