import type { CSSProperties } from "react";

import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";
import type {
  TrialCell,
  TrialFigureProps,
  TrialPieceProps,
  TrialWorld,
} from "@/games/number-snake/ui/world-trial/trial-world";

// 朝の低い光を左上から受ける。石も砂の筋も、左上が明るく、右下に影が落ちる。

const CLEAR_MS = 2200;
const CLEAR_RUN_START_MS = 120;
const CLEAR_RUN_MS = 1200;

const SAND = "#baae96";
const RAKED = "#e6decd";
const GROOVE = "#a8997d";
const EDGE = "#7d6f55";
const CREST = "#fffcf3";
const RING = "#17698c";

/** 筋を引いた帯の半分の幅と、5本の筋の位置。 */
const BAND = 21;
const GROOVES = [-16, -8, 0, 8, 16];

/** 砂・苔・木の地のむら。1枚の絵として1度だけ描かれる。 */
function grain(
  frequency: string,
  octaves: number,
  colorMatrix: string,
  size: number,
) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><filter id='g' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${frequency}' numOctaves='${octaves}' seed='4' stitchTiles='stitch'/><feColorMatrix values='${colorMatrix}'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

const sandGrain = grain(
  "0.8",
  2,
  "0 0 0 0 0.32  0 0 0 0 0.27  0 0 0 0 0.19  0 0 0 1.5 -0.66",
  200,
);
const sandDrift = grain(
  "0.018 0.024",
  3,
  "0 0 0 0 0.36  0 0 0 0 0.3  0 0 0 0 0.2  0 0 0 1.3 -0.52",
  400,
);
const mossGrain = grain(
  "0.55",
  4,
  "0 0 0 0 0.3  0 0 0 0 0.36  0 0 0 0 0.14  0 0 0 0.8 -0.34",
  240,
);
const woodGrain = grain(
  "0.006 0.28",
  3,
  "0 0 0 0 0.2  0 0 0 0 0.1  0 0 0 0 0.03  0 0 0 1.7 -0.72",
  420,
);

type Point = readonly [x: number, y: number];

/** 中心からの長さを順に並べた、角の丸い石の輪郭。 */
function outline(radii: readonly number[], turn: number): string {
  const points = radii.map((radius, index): Point => {
    const angle = turn + (index / radii.length) * Math.PI * 2;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
  const middle = (index: number) => {
    const [ax, ay] = points[index % points.length] as Point;
    const [bx, by] = points[(index + 1) % points.length] as Point;
    return `${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2).toFixed(1)}`;
  };
  return `M${middle(points.length - 1)}${points
    .map(([x, y], index) => `Q${x.toFixed(1)} ${y.toFixed(1)} ${middle(index)}`)
    .join("")}Z`;
}

const rocks = [
  outline([38, 36, 40, 36, 40, 35, 39, 36], 0.2),
  outline([40, 35, 38, 38, 36, 40, 36, 38], 0.5),
  outline([38, 40, 35, 38, 39, 36, 40, 35], 0.8),
  outline([39, 35, 40, 36, 38, 39, 36, 38], 0),
];
/** 岩の根元の陰の側にだけ付く苔。 */
const mosses = [
  outline([43, 47, 42, 44, 40, 34, 30, 30, 30, 34], 0.1),
  outline([40, 43, 47, 42, 45, 41, 32, 30, 30, 32], 0.3),
];

const css = `
.garden-num{font-family:ui-sans-serif,system-ui,sans-serif;font-weight:700;font-size:43px;letter-spacing:-.045em;font-variant-numeric:tabular-nums;text-anchor:middle}
.garden-set,.garden-ripple{transform-box:fill-box;transform-origin:center}
.garden-ripple{opacity:0}
@media (prefers-reduced-motion:no-preference){
.garden-set{animation:garden-set 220ms cubic-bezier(.3,0,.3,1) backwards}
.garden-rake{animation:garden-rake 260ms cubic-bezier(.3,.1,.3,1) backwards}
.garden-bed{animation:garden-fade 200ms ease-out backwards}
.garden-run .garden-lit{animation:garden-fade 420ms ease-out backwards}
.garden-run .garden-ripple{animation:garden-ripple 620ms ease-out backwards}
.garden-run .garden-morning{animation:garden-morning 700ms ease-out ${CLEAR_RUN_START_MS + CLEAR_RUN_MS}ms backwards}
}
@keyframes garden-set{from{transform:translateY(-10%) scale(1.18)}}
@keyframes garden-rake{from{transform:scaleX(0)}}
@keyframes garden-fade{from{opacity:0}}
@keyframes garden-ripple{0%{opacity:0;transform:scale(.72)}30%{opacity:1}100%{opacity:0;transform:scale(1.25)}}
@keyframes garden-morning{from{opacity:0}}
`;

type StoneTone = "rock" | "red-rock" | "pebble" | "red-pebble";

const stoneTones: Record<
  StoneTone,
  { side: string; top: readonly [string, string, string] }
> = {
  rock: { side: "#23292c", top: ["#7c8788", "#4c5659", "#333b3e"] },
  "red-rock": { side: "#6d1710", top: ["#e0705a", "#bd3a28", "#962417"] },
  pebble: { side: "#a49c8d", top: ["#ffffff", "#fbf9f3", "#e6e0d4"] },
  "red-pebble": { side: "#b5372a", top: ["#fff3ee", "#ffdcd0", "#f0a794"] },
};

function Defs() {
  return (
    <defs>
      {Object.entries(stoneTones).map(([tone, { top }]) => (
        <linearGradient
          key={tone}
          id={`garden-${tone}`}
          x1="0.15"
          y1="0.05"
          x2="0.8"
          y2="0.95"
        >
          <stop offset="0" stopColor={top[0]} />
          <stop offset="0.45" stopColor={top[1]} />
          <stop offset="1" stopColor={top[2]} />
        </linearGradient>
      ))}
      <linearGradient id="garden-sheen" x1="0.2" y1="0.02" x2="0.52" y2="0.55">
        <stop offset="0" stopColor="#fff" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="garden-shadow">
        <stop offset="0.66" stopColor="#3b2f1c" stopOpacity="0.55" />
        <stop offset="1" stopColor="#3b2f1c" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="garden-hollow" cx="0.6" cy="0.66" r="0.6">
        <stop offset="0" stopColor="#c2b69e" />
        <stop offset="0.6" stopColor="#a69a81" />
        <stop offset="1" stopColor="#83765d" />
      </radialGradient>
      <radialGradient id="garden-sun" cx="0.18" cy="0.1" r="1.1">
        <stop offset="0" stopColor="#ffe9b8" stopOpacity="0.5" />
        <stop offset="0.55" stopColor="#ffe9bd" stopOpacity="0.2" />
        <stop offset="1" stopColor="#ffe9bd" stopOpacity="0" />
      </radialGradient>
      <pattern
        id="garden-raked"
        width="100"
        height="10"
        patternUnits="userSpaceOnUse"
      >
        <rect width="100" height="10" fill="#d9cfba" />
        <path
          d="M0 4H100"
          stroke={GROOVE}
          strokeOpacity="0.42"
          strokeWidth="1.8"
        />
        <path
          d="M0 6.2H100"
          stroke={CREST}
          strokeOpacity="0.7"
          strokeWidth="1.6"
        />
      </pattern>
      <symbol id="garden-empty" viewBox="-50 -50 100 100" overflow="visible">
        <path
          d={outline([22, 18, 23, 19, 21, 24, 18], 0.4)}
          fill="url(#garden-hollow)"
        />
      </symbol>
      {mosses.map((d, shape) => (
        <symbol
          key={d}
          id={`garden-moss-${shape}`}
          viewBox="-50 -50 100 100"
          overflow="visible"
        >
          <g strokeLinecap="round">
            <path
              d={d}
              fill="#4a6330"
              stroke="#3c5226"
              strokeWidth="5"
              strokeDasharray="0.1 5 0.1 3.7 0.1 6.4 0.1 4.4"
            />
            <path
              d={d}
              fill="none"
              stroke="#7d964a"
              strokeWidth="3.4"
              strokeDasharray="0.1 5 0.1 3.7 0.1 6.4 0.1 4.4"
              transform="translate(-1 -1.4) scale(.98)"
            />
            <path
              d={d}
              fill="none"
              stroke="#71893f"
              strokeWidth="3.8"
              strokeDasharray="0.1 6.6 0.1 4.6 0.1 5.4"
              transform="scale(.89)"
            />
          </g>
        </symbol>
      ))}
      {rocks.map((d, shape) =>
        (Object.keys(stoneTones) as StoneTone[]).map((tone) => (
          <symbol
            key={tone + d}
            id={`garden-${tone}-${shape}`}
            viewBox="-50 -50 100 100"
            overflow="visible"
          >
            <path d={d} fill={stoneTones[tone].side} />
            <path
              d={d}
              fill={`url(#garden-${tone})`}
              transform="translate(-1 -2.4) scale(.93)"
            />
            <path
              d={d}
              fill="url(#garden-sheen)"
              fillOpacity={tone.endsWith("rock") ? 0.34 : 0.8}
              transform="translate(-3 -5) scale(.8)"
            />
          </symbol>
        )),
      )}
    </defs>
  );
}

function Stone({
  number,
  given,
  separated,
  shape,
}: Pick<TrialCell, "number" | "given" | "separated"> & { shape: number }) {
  const tone: StoneTone = `${separated ? "red-" : ""}${given ? "rock" : "pebble"}`;
  return (
    <>
      <circle cx="5" cy="8" r="44" fill="url(#garden-shadow)" />
      {given && (
        <use
          href={`#garden-moss-${shape % 2}`}
          x={-50}
          y={-50}
          width={100}
          height={100}
        />
      )}
      <use
        href={`#garden-${tone}-${shape}`}
        x={-50}
        y={-50}
        width={100}
        height={100}
      />
      <text
        className="garden-num"
        x={-1}
        dy="0.345em"
        fill={given ? "#fffdf4" : separated ? "#a81e12" : "#24292a"}
      >
        {number}
      </text>
    </>
  );
}

function runDelay(order: number, last: number): CSSProperties {
  return {
    animationDelay: `${CLEAR_RUN_START_MS + (CLEAR_RUN_MS * order) / last}ms`,
  };
}

/** 石を囲む筋。つながった石にだけ引く。 */
function Bed({ x, y, fresh }: Pick<TrialCell, "x" | "y"> & { fresh: boolean }) {
  return (
    <g className={fresh ? "garden-bed" : undefined}>
      <circle cx={x} cy={y} r="48" fill={EDGE} />
      <circle cx={x} cy={y} r="45.5" fill={RAKED} />
      <circle
        cx={x + 1.3}
        cy={y + 1.5}
        r="41"
        fill="none"
        stroke={CREST}
        strokeWidth="2"
      />
      <circle
        cx={x}
        cy={y}
        r="41"
        fill="none"
        stroke={GROOVE}
        strokeWidth="2.2"
      />
    </g>
  );
}

type RakedLinkProps = {
  link: NumberSnakeLink;
  cells: TrialFigureProps["cells"];
  fresh: boolean;
  /** 新しい石へ向けて引くため、大きい数字の側から引き始めるか。 */
  fromEnd: boolean;
  completed: boolean;
  last: number;
};

function RakedLink({
  link,
  cells,
  fresh,
  fromEnd,
  completed,
  last,
}: RakedLinkProps) {
  const [start, end] = fromEnd
    ? [cells.get(link.number + 1), cells.get(link.number)]
    : [cells.get(link.number), cells.get(link.number + 1)];
  if (link.state !== "connected" || !start || !end) {
    return null;
  }
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  // 筋の右下の縁に光が当たるよう、筋に直角な向きのずれを光の向きから出す。
  const lit = (dx - dy) / length >= -0.01 ? 2 : -2;
  const lines = (shift: number) =>
    GROOVES.map((offset) => `M0 ${offset + shift}H${length}`).join("");
  return (
    <g transform={`translate(${start.x} ${start.y}) rotate(${angle})`}>
      <g className={fresh ? "garden-rake" : undefined}>
        <rect y={-BAND - 3} width={length} height={BAND * 2 + 6} fill={EDGE} />
        <rect y={-BAND} width={length} height={BAND * 2} fill={RAKED} />
        {completed && (
          <rect
            className="garden-lit"
            style={runDelay(link.number - 0.5, last)}
            y={-BAND}
            width={length}
            height={BAND * 2}
            fill="#fff1cc"
          />
        )}
        <path d={lines(lit)} stroke={CREST} strokeWidth="2.2" />
        <path d={lines(0)} stroke={GROOVE} strokeWidth="2.4" />
      </g>
    </g>
  );
}

function Figure({
  size,
  cells,
  emptyCells,
  links,
  strandLengthByNumber,
  placedNow,
  linkedNow,
  completed,
  clearing,
}: TrialFigureProps) {
  const last = links.length + 1;
  const stones = [...cells.values()].sort((a, b) => a.number - b.number);
  const board = { width: size * 100, height: size * 100, rx: size * 5 };
  return (
    <g className={clearing ? "garden-run" : undefined}>
      <style>{css}</style>
      <Defs />
      {completed && (
        <rect className="garden-morning" {...board} fill="url(#garden-raked)" />
      )}
      {emptyCells.map(({ row, column, x, y }) => (
        <use
          key={`${row}-${column}`}
          href="#garden-empty"
          transform={`translate(${x} ${y}) rotate(${((row * 3 + column * 5) % 8) * 9 - 32})`}
          x={-50}
          y={-50}
          width={100}
          height={100}
        />
      ))}
      {stones.map(({ number, x, y }) =>
        (strandLengthByNumber.get(number) ?? 1) > 1 ? (
          <Bed
            key={number}
            x={x}
            y={y}
            fresh={linkedNow.has(number) || linkedNow.has(number - 1)}
          />
        ) : null,
      )}
      {links.map((link) => (
        <RakedLink
          key={link.number}
          link={link}
          cells={cells}
          fresh={linkedNow.has(link.number)}
          fromEnd={
            placedNow.has(link.number) && !placedNow.has(link.number + 1)
          }
          completed={completed}
          last={last}
        />
      ))}
      {completed && (
        <rect className="garden-morning" {...board} fill="url(#garden-sun)" />
      )}
      {stones.map((cell) => {
        const { number, x, y, row, column, ringed } = cell;
        return (
          <g
            key={`${number}-${row}-${column}`}
            transform={`translate(${x} ${y})`}
          >
            {completed && (
              <circle
                className="garden-ripple"
                style={runDelay(number - 1, last)}
                r="52"
                fill="none"
                stroke="#fffaf0"
                strokeWidth="9"
              />
            )}
            <g className={placedNow.has(number) ? "garden-set" : undefined}>
              <Stone {...cell} shape={(row * 3 + column * 5) % 4} />
            </g>
            {ringed && (
              <g fill="none">
                <circle r="44.5" stroke="#fff" strokeWidth="8" />
                <circle r="44.5" stroke={RING} strokeWidth="5" />
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

function Piece({ number, selected }: TrialPieceProps) {
  return (
    <g transform="translate(50 50)">
      <Stone
        number={number}
        given={false}
        separated={false}
        shape={number % 4}
      />
      {selected && (
        <g fill="none">
          <circle r="45" stroke="#fff" strokeWidth="9" />
          <circle r="45" stroke={RING} strokeWidth="5.5" />
        </g>
      )}
    </g>
  );
}

export const world: TrialWorld = {
  id: "garden",
  label: "石庭",
  Page: () => (
    <div
      className="size-full"
      style={{
        backgroundColor: "#d0d4ba",
        backgroundImage: `radial-gradient(ellipse 90% 60% at 30% 25%, rgb(255 253 235 / 0.55), transparent), ${mossGrain}`,
      }}
    />
  ),
  boardStyle: {
    backgroundColor: SAND,
    backgroundImage: `${sandGrain}, ${sandDrift}`,
    boxShadow:
      "inset 0 3px 7px rgb(70 55 30 / 0.45), 0 0 0 1px #6f6e66, 0 0 0 2px #e9e7df, 0 0 0 5.5px #b4b2a8, 0 0 0 6.5px #75746b, 0 7px 14px 4px rgb(50 60 30 / 0.35)",
  },
  Figure,
  padStyle: {
    backgroundColor: "#a67c52",
    backgroundImage: `${woodGrain}, linear-gradient(#b48a5e, #94693f)`,
    boxShadow:
      "inset 0 3px 7px rgb(45 25 8 / 0.6), 0 0 0 1px #5b3d20, 0 0 0 3.5px #c49a6b, 0 0 0 4.5px #6b4826, 0 4px 9px 2px rgb(50 60 30 / 0.3)",
    ...({
      "--bead-hollow": "#7d5733",
      "--bead-focus": "#fff6d8",
    } as CSSProperties),
  },
  Piece,
  clearMs: CLEAR_MS,
};
