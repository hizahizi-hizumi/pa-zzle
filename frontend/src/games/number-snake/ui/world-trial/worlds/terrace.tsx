import { type CSSProperties, useMemo } from "react";

import type {
  TrialCell,
  TrialFigureProps,
  TrialPieceProps,
  TrialWorld,
} from "@/games/number-snake/ui/world-trial/trial-world";

/** 完成の水が、1枚目から最後の田まで走り切るまで。 */
const RUN_MS = 1200;
const CLEAR_MS = 2050;

const INK = "#12263a";
const SHORE = "#3c6b80";
const ALERT = "#b3130f";
const RING = "#ffe14d";
const RING_EDGE = "#4b3410";

const css = `
.terrace-fill{animation:terrace-fill 290ms ease-out backwards;transform-box:fill-box;transform-origin:50% 50%}
.terrace-drop{animation:terrace-drop 280ms cubic-bezier(.3,1.4,.5,1) backwards}
.terrace-run{animation:terrace-show 320ms ease-out backwards}
.terrace-glint{opacity:0;animation:terrace-glint 560ms ease-out}
@keyframes terrace-fill{from{transform:scale(.55);opacity:.2}}
@keyframes terrace-drop{from{transform:scale(.4);opacity:0}}
@keyframes terrace-show{from{opacity:0}}
@keyframes terrace-glint{0%{opacity:0}35%{opacity:.75}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){
.terrace-fill,.terrace-drop,.terrace-run,.terrace-glint{animation:none}}
`;

type Point = readonly [x: number, y: number];

/**
 * 横のあぜの中心。段の線としてうねらせる。押せる範囲は等間隔のマスなので、
 * あぜの中心はマスの境目から4までしか離さず、曲線らしさはあぜの太さで出す。
 */
function getContourY(line: number, x: number): number {
  return (
    line * 100 +
    2.7 * Math.sin(x / 150 + line * 0.75 + 0.4) +
    1.2 * Math.sin(x / 62 + line * 2.1)
  );
}

/** 横のあぜの太さの半分。中心のずれより太いので、田は隣のマスへはみ出さない。 */
function getContourHalf(line: number, x: number): number {
  return (
    9 + 2.9 * Math.sin(x / 88 + line * 1.7) + 1.6 * Math.sin(x / 41 + line)
  );
}

/** 縦のあぜの傾きと、上・中ほど・下の太さの半分。段ごとに変える。 */
function getBund(row: number, line: number) {
  const lean = (((row * 5 + line * 3) % 7) - 3) * 1.2;
  return {
    x: line * 100,
    lean,
    top: 6 + ((row * 3 + line * 5) % 6) * 1.4,
    middle: 5 + ((row + line * 2) % 3) * 0.8,
    bottom: 6 + ((row * 2 + line * 7 + 3) % 6) * 1.4,
  };
}

function format([x, y]: Point): string {
  return `${x.toFixed(1)} ${y.toFixed(1)}`;
}

function getMiddle(a: Point, b: Point): Point {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}

/** 点を通り過ぎずに丸める、閉じた曲線。 */
function getSmoothPath(points: readonly Point[]): string {
  const first = points[0] as Point;
  const start = getMiddle(points.at(-1) as Point, first);
  return points.reduce(
    (path, point, index) => {
      const next = points[(index + 1) % points.length] as Point;
      return `${path}Q${format(point)} ${format(getMiddle(point, next))}`;
    },
    `M${format(start)}`,
  );
}

/** 1枚の田の形を決める点。まわりのあぜの太さの分だけ、マスの内側へ寄せる。 */
function getFieldPoints(row: number, column: number): Point[] {
  const left = getBund(row, column);
  const right = getBund(row, column + 1);
  const start = (column + 0.3 + ((row * 2 + column) % 4) * 0.04) * 100;
  const end = (column + 0.7 - ((row + column * 3) % 4) * 0.04) * 100;
  const middle = (row + 0.5) * 100;
  const top = (x: number): Point => [
    x,
    getContourY(row, x) + getContourHalf(row, x),
  ];
  const bottom = (x: number): Point => [
    x,
    getContourY(row + 1, x) - getContourHalf(row + 1, x),
  ];
  return [
    top(left.x + left.lean + left.top),
    top(start),
    top(end),
    top(right.x + right.lean - right.top),
    [right.x - right.middle, middle],
    bottom(right.x - right.lean - right.bottom),
    bottom(end),
    bottom(start),
    bottom(left.x - left.lean + left.bottom),
    [left.x + left.middle, middle],
  ];
}

/** 丸めた曲線を細かい折れ線にする。水口の岸を田の縁へぴったり届かせるために使う。 */
function getOutline(points: readonly Point[]): Point[] {
  return points.flatMap((point, index) => {
    const start = getMiddle(points.at(index - 1) as Point, point);
    const end = getMiddle(point, points[(index + 1) % points.length] as Point);
    return [0, 0.25, 0.5, 0.75].map((t): Point => {
      const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
      return [
        a * start[0] + b * point[0] + c * end[0],
        a * start[1] + b * point[1] + c * end[1],
      ];
    });
  });
}

/** 点 `at` を通る向き `[ux, uy]` の線が、田の縁と交わる所。 */
function getCrossings(
  outline: readonly Point[],
  at: Point,
  [ux, uy]: Point,
): number[] {
  return outline.flatMap((a, index) => {
    const b = outline[(index + 1) % outline.length] as Point;
    const sideA = (a[0] - at[0]) * uy - (a[1] - at[1]) * ux;
    const sideB = (b[0] - at[0]) * uy - (b[1] - at[1]) * ux;
    if (sideA > 0 === sideB > 0) {
      return [];
    }
    const t = sideA / (sideA - sideB);
    const x = a[0] + (b[0] - a[0]) * t - at[0];
    const y = a[1] + (b[1] - a[1]) * t - at[1];
    return [x * ux + y * uy];
  });
}

/** 田と田をつなぐ水路。`banks` は両岸で、田の縁から田の縁まで届く。 */
function getChannel(
  from: TrialCell,
  to: TrialCell,
  size: number,
  crossed: boolean,
) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const u: Point = [(to.x - from.x) / length, (to.y - from.y) / length];
  const diagonal = from.x !== to.x && from.y !== to.y;
  const [neck, widest] = crossed ? [9, 15] : diagonal ? [14, 21] : [21, 28];
  const limit = diagonal ? 44 : 20;
  const place = (along: number, side: number): Point => [
    (from.x + to.x) / 2 + u[0] * along - u[1] * side,
    (from.y + to.y) / 2 + u[1] * along + u[0] * side,
  ];
  const outlines = [from, to].map(({ row, column }) =>
    getOutline(getFieldPoints(row, column)),
  ) as [Point[], Point[]];
  const [near, far] = [-1, 1].map((sign): Bank => {
    let mouth = widest;
    let start = 0;
    let end = 0;
    // 縁が水路と並ぶ所では岸が田の中まで伸びるので、短く届く幅まで口を狭める。
    for (; ; mouth -= 2) {
      const at = place(0, sign * mouth);
      start = Math.max(...getCrossings(outlines[0], at, u), -length);
      end = Math.min(...getCrossings(outlines[1], at, u), length);
      if ((start > -limit && end < limit) || mouth <= neck) {
        break;
      }
    }
    start = Math.max(start, -limit);
    end = Math.min(end, limit);
    const squeeze = Math.min(2 * (mouth - neck), (end - start) * 0.4);
    return {
      start: place(start, sign * mouth),
      bend: place((start + end) / 2, sign * (mouth - squeeze)),
      end: place(end, sign * mouth),
      inStart: place(start - 12, sign * neck),
      inEnd: place(end + 12, sign * neck),
    };
  }) as [Bank, Bank];
  const along = ({ start, bend, end }: Bank) =>
    `${format(start)}Q${format(bend)} ${format(end)}`;
  // 流れの筋は、水口で絞られる両岸に沿わせ、数字の真横を空ける。
  const reach = diagonal ? 27 : 19;
  const inner = crossed ? 3 : 10;
  const getStream = (side: number) =>
    `M${format(place(-reach, side * (neck - inner / 2)))}Q${format(place(0, side * (neck - inner)))} ${format(place(reach, side * (neck - inner / 2)))}`;
  const getBox = (reach: number, half: number) =>
    `M${format(place(-reach, -half))}L${format(place(reach, -half))}L${format(place(reach, half))}L${format(place(-reach, half))}Z`;
  return {
    diagonal,
    /** 上を渡す木の樋の、側板の外形と水。 */
    flume: { frame: getBox(29, 16), water: getBox(33, 9.5) },
    banks: [`M${along(near)}`, `M${along(far)}`],
    stream: `${getStream(-1)}${getStream(1)}`,
    water: `M${along(near)}L${format(near.inEnd)}L${format(far.inEnd)}L${format(far.end)}Q${format(far.bend)} ${format(far.start)}L${format(far.inStart)}L${format(near.inStart)}Z`,
  };
}

type Bank = Record<"start" | "bend" | "end" | "inStart" | "inEnd", Point>;

function getContourPath(line: number, size: number, offset = 0): string {
  const steps = size * 4;
  return Array.from({ length: steps + 1 }, (_, index) => {
    const x = (index / steps) * (size * 100 + 40) - 20;
    return format([x, getContourY(line, x) + offset]);
  }).reduce((path, point) => `${path}${path ? "L" : "M"}${point}`, "");
}

/** 盤の外形。山の斜面の、ゆるく波打つ縁。 */
function getHillPath(size: number, spread: number): string {
  const wide = size * 100;
  const steps = size;
  const wave = (value: number, phase: number) =>
    spread + 4 * Math.sin(value / 95 + phase);
  const along = Array.from(
    { length: steps },
    (_, index) => ((index + 0.5) / steps) * wide,
  );
  return getSmoothPath([
    [-spread, -spread],
    ...along.map((x): Point => [x, -wave(x, 0.5)]),
    [wide + spread, -spread],
    ...along.map((y): Point => [wide + wave(y, 2), y]),
    [wide + spread, wide + spread],
    ...along.toReversed().map((x): Point => [x, wide + wave(x, 4)]),
    [-spread, wide + spread],
    ...along.toReversed().map((y): Point => [-wave(y, 1), y]),
  ]);
}

function Sky({ id, wide, dawn }: { id: string; wide: number; dawn: boolean }) {
  const [top, middle, bottom] = dawn
    ? ["#8fd0f2", "#d3ecf3", "#ffe3b0"]
    : ["#8fc4e0", "#acd4e4", "#c5e0e4"];
  const clouds = [
    [0.2, 0.17, 0.3, 0.07],
    [0.34, 0.22, 0.24, 0.05],
    [0.78, 0.36, 0.28, 0.07],
    [0.64, 0.41, 0.24, 0.045],
    [0.24, 0.61, 0.3, 0.06],
    [0.42, 0.66, 0.24, 0.045],
    [0.8, 0.84, 0.3, 0.06],
  ] as const;
  return (
    <>
      <linearGradient id={`${id}-air`} x1="0" y1="0" x2=".25" y2="1">
        <stop offset="0" stopColor={top} />
        <stop offset=".55" stopColor={middle} />
        <stop offset="1" stopColor={bottom} />
      </linearGradient>
      <pattern
        id={id}
        x="-40"
        y="-40"
        width={wide + 80}
        height={wide + 80}
        patternUnits="userSpaceOnUse"
      >
        <rect width={wide + 80} height={wide + 80} fill={`url(#${id}-air)`} />
        {clouds.map(([x, y, rx, ry]) => (
          <ellipse
            key={y}
            cx={x * wide + 40}
            cy={y * wide + 40}
            rx={rx * wide}
            ry={ry * wide}
            fill="url(#terrace-cloud)"
          />
        ))}
        {dawn && (
          <circle
            cx={wide * 0.62 + 40}
            cy={wide * 0.7 + 40}
            r={wide * 0.5}
            fill="url(#terrace-sun)"
          />
        )}
      </pattern>
    </>
  );
}

function Defs({ wide }: { wide: number }) {
  return (
    <defs>
      <radialGradient id="terrace-cloud">
        <stop offset="0" stopColor="#fff" stopOpacity=".95" />
        <stop offset=".45" stopColor="#fff" stopOpacity=".6" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="terrace-sun">
        <stop offset="0" stopColor="#fffbe0" />
        <stop offset=".3" stopColor="#ffeaa6" stopOpacity=".85" />
        <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
      </radialGradient>
      <Sky id="terrace-sky" wide={wide} dawn={false} />
      <Sky id="terrace-dawn" wide={wide} dawn={true} />
      <linearGradient id="terrace-grass" x1="0" y1="0" x2=".3" y2="1">
        <stop offset="0" stopColor="#93ab5c" />
        <stop offset="1" stopColor="#6f8d49" />
      </linearGradient>
      {[
        { id: "terrace-soil", ground: "#d3b685", stubble: "#ad8b58" },
        { id: "terrace-mud", ground: "#96764f", stubble: "#77592f" },
      ].map(({ id, ground, stubble }) => (
        <pattern
          key={id}
          id={id}
          width="26"
          height="22"
          patternUnits="userSpaceOnUse"
        >
          <rect width="26" height="22" fill={ground} />
          <path
            d="M6 8l-3-3.5M6.5 8V3M7 8l3-3.5M19 19l-3-3.5M19.5 19v-5M20 19l3-3.5"
            stroke={stubble}
            strokeWidth="1.3"
            strokeLinecap="round"
            fill="none"
          />
        </pattern>
      ))}
      <linearGradient id="terrace-recess" x1="0" y1="0" x2=".12" y2="1">
        <stop offset="0" stopColor="#2f2a10" stopOpacity=".42" />
        <stop offset=".16" stopColor="#2f2a10" stopOpacity=".1" />
        <stop offset=".3" stopColor="#2f2a10" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="terrace-puddle" x1="0" y1="0" x2=".2" y2="1">
        <stop offset="0" stopColor="#b9d3d6" />
        <stop offset="1" stopColor="#d9e6e0" />
      </linearGradient>
      <linearGradient id="terrace-wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fbeccb" />
        <stop offset="1" stopColor="#e2c48f" />
      </linearGradient>
    </defs>
  );
}

const PUDDLE = "M-38-8C-38-28-22-35-2-35S36-30 38-9 34 29 11 34-38 22-38-8Z";

/** 数字の印。見えている数字は田に立てた木札、置いた数字は水の面そのもの。 */
function Mark({
  number,
  given,
  separated,
}: {
  number: number;
  given: boolean;
  separated: boolean;
}) {
  return (
    <>
      {given && (
        <>
          <path d="M-31-20H35V29H-31Z" fill="#2c2410" opacity=".28" />
          <path d="M-5 20H5V38H-5Z" fill="#8a6236" />
          <rect
            x="-34"
            y="-25"
            width="68"
            height="50"
            rx="5"
            fill={separated ? "#c4241d" : "url(#terrace-wood)"}
            stroke={separated ? "#7c1512" : "#8a6236"}
            strokeWidth="3"
          />
        </>
      )}
      <text
        dy=".355em"
        fontSize={47}
        fontWeight={700}
        letterSpacing="-1"
        textAnchor="middle"
        fill={
          given ? (separated ? "#fff" : "#33200d") : separated ? ALERT : INK
        }
      >
        {number}
      </text>
    </>
  );
}

function Ring() {
  return (
    <g fill="none">
      <ellipse rx="45" ry="41" stroke={RING_EDGE} strokeWidth="10" />
      <ellipse rx="45" ry="41" stroke={RING} strokeWidth="6" />
    </g>
  );
}

/** あぜを切った水口と、田と田をつなぐ水。斜めは、あぜの角を抜ける水路になる。 */
function Channel({
  channel,
  bridge,
  opening,
  dawnMs,
}: {
  channel: ReturnType<typeof getChannel>;
  /** ほかの水路の上を渡す木の樋か。 */
  bridge: boolean;
  opening: boolean;
  /** 朝の空に変わるまで。変わっているなら 0、変わらないなら null。 */
  dawnMs: number | null;
}) {
  const water = bridge ? channel.flume.water : channel.water;
  return (
    <g className={opening ? "terrace-run" : undefined}>
      {bridge ? (
        <>
          <path
            d={channel.flume.frame}
            transform="translate(3 6)"
            fill="#16240f"
            opacity=".42"
          />
          <path
            d={channel.flume.frame}
            fill="#dcb67c"
            stroke="#6f4a24"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </>
      ) : (
        channel.banks.map((d) => (
          <g key={d} fill="none">
            {channel.diagonal && (
              <path
                d={d}
                stroke="#86a052"
                strokeWidth="15"
                pathLength="100"
                strokeDasharray="76 100"
                strokeDashoffset="-12"
                strokeLinecap="round"
              />
            )}
            <path
              d={d}
              stroke={SHORE}
              strokeWidth="5.5"
              strokeLinecap="round"
            />
          </g>
        ))
      )}
      <path d={water} fill="url(#terrace-sky)" />
      {dawnMs !== null && (
        <path
          d={water}
          fill="url(#terrace-dawn)"
          className={dawnMs > 0 ? "terrace-run" : undefined}
          style={dawnMs > 0 ? { animationDelay: `${dawnMs}ms` } : undefined}
        />
      )}
      <path
        d={channel.stream}
        fill="none"
        stroke="#fff"
        strokeOpacity=".85"
        strokeWidth="3"
        strokeLinecap="round"
      />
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
  const last = size * size;
  const wide = size * 100;
  const list = [...cells.values()].sort((a, b) => a.number - b.number);
  const getArrivalMs = (number: number) => ((number - 1) / (last - 1)) * RUN_MS;
  const isLinked = (number: number) => links[number - 1]?.state === "connected";
  const lines = Array.from({ length: size - 1 }, (_, index) => index + 1);
  const fields = useMemo(
    () =>
      Array.from({ length: size * size }, (_, index) =>
        getSmoothPath(getFieldPoints(Math.floor(index / size), index % size)),
      ),
    [size],
  );
  const channels = useMemo(() => {
    const joined = links.flatMap(({ number, state }) => {
      const from = cells.get(number);
      const to = cells.get(number + 1);
      return state === "connected" && from && to ? [{ number, from, to }] : [];
    });
    const numbersByMiddle = new Map<string, number[]>();
    for (const { number, from, to } of joined) {
      const key = `${from.x + to.x}:${from.y + to.y}`;
      numbersByMiddle.set(key, [...(numbersByMiddle.get(key) ?? []), number]);
    }
    // 斜めの水路は、縦横の水口の上に、小さい数字の道から順に重ねる。
    return joined
      .map(({ number, from, to }) => {
        const meeting =
          numbersByMiddle.get(`${from.x + to.x}:${from.y + to.y}`) ?? [];
        return {
          number,
          channel: getChannel(from, to, size, meeting.length > 1),
          bridge: meeting.length > 1 && number === Math.max(...meeting),
        };
      })
      .sort((a, b) => Number(a.channel.diagonal) - Number(b.channel.diagonal));
  }, [cells, links, size]);
  return (
    <>
      <style>{css}</style>
      <Defs wide={wide} />
      <path
        d={getHillPath(size, 9)}
        transform="translate(0 9)"
        fill="#47602f"
      />
      <path
        d={getHillPath(size, 9)}
        fill="url(#terrace-grass)"
        stroke="#5c7a3a"
        strokeWidth="2"
      />
      <clipPath id="terrace-hill">
        <path d={getHillPath(size, 8)} />
      </clipPath>
      <g fill="none" clipPath="url(#terrace-hill)">
        {lines.map((line) => (
          <g key={line}>
            <path
              d={getContourPath(line, size, 0)}
              stroke="#5f7d3b"
              strokeWidth="11"
            />
            <path
              d={getContourPath(line, size, 4)}
              stroke="#45602d"
              strokeWidth="4"
            />
            <path
              d={getContourPath(line, size, -4.5)}
              stroke="#b9cc80"
              strokeWidth="3"
            />
          </g>
        ))}
      </g>
      {emptyCells.map(({ row, column }) => (
        <g key={`${row}:${column}`}>
          <path
            d={fields[row * size + column]}
            fill="url(#terrace-soil)"
            stroke="#94733f"
            strokeWidth="2.5"
          />
          <path d={fields[row * size + column]} fill="url(#terrace-recess)" />
        </g>
      ))}
      {list.map(({ number, row, column }) => {
        const d = fields[row * size + column];
        const linked = (strandLengthByNumber.get(number) ?? 1) > 1;
        // すでに水の入っていた田は、つながりが増えても満たし直さない。
        const fresh =
          (isLinked(number) || isLinked(number - 1)) &&
          (!isLinked(number) || linkedNow.has(number)) &&
          (!isLinked(number - 1) || linkedNow.has(number - 1));
        return (
          <g key={number}>
            <path
              d={d}
              fill="url(#terrace-mud)"
              stroke={linked ? SHORE : "#5d4423"}
              strokeWidth={linked ? 5.5 : 3}
            />
            {linked && (
              <path
                d={d}
                fill="url(#terrace-sky)"
                className={fresh && !completed ? "terrace-fill" : undefined}
              />
            )}
            {completed && (
              <path
                d={d}
                fill="url(#terrace-dawn)"
                className={clearing ? "terrace-run" : undefined}
                style={
                  clearing
                    ? { animationDelay: `${getArrivalMs(number)}ms` }
                    : undefined
                }
              />
            )}
            <path
              d={d}
              fill="url(#terrace-recess)"
              opacity={linked ? 0.35 : 1}
            />
          </g>
        );
      })}
      {channels.map(({ number, channel, bridge }) => (
        <Channel
          key={number}
          channel={channel}
          bridge={bridge}
          opening={linkedNow.has(number) && !completed}
          dawnMs={
            completed ? (clearing ? getArrivalMs(number + 0.5) : 0) : null
          }
        />
      ))}
      {list.map(({ number, x, y, row, column, given, separated, ringed }) => (
        <g key={number}>
          {clearing && (
            <path
              d={fields[row * size + column]}
              fill="#fff"
              className="terrace-glint"
              style={{ animationDelay: `${getArrivalMs(number)}ms` }}
            />
          )}
          {separated && !given && (
            <path
              d={fields[row * size + column]}
              fill="#ffe6df"
              stroke="#cf2a22"
              strokeWidth="8"
            />
          )}
          <g transform={`translate(${x} ${y})`}>
            {!given &&
              !separated &&
              (strandLengthByNumber.get(number) ?? 1) === 1 && (
                <path
                  d={PUDDLE}
                  transform="scale(.85)"
                  fill="url(#terrace-puddle)"
                  stroke={SHORE}
                  strokeWidth="2.5"
                />
              )}
            {ringed && <Ring />}
            <g
              className={
                placedNow.has(number) && !completed ? "terrace-drop" : undefined
              }
            >
              <Mark number={number} given={given} separated={separated} />
            </g>
          </g>
        </g>
      ))}
    </>
  );
}

function Piece({ number, selected }: TrialPieceProps) {
  return (
    <g transform="translate(50 50)">
      <path
        d={PUDDLE}
        transform="scale(1.18)"
        fill={selected ? "#fff" : "url(#terrace-puddle)"}
        stroke="#5d4423"
        strokeWidth="2.5"
      />
      {selected && <Ring />}
      <Mark number={number} given={false} separated={false} />
    </g>
  );
}

/** 朝もやの山と、盤の棚田へ続く斜面。 */
function Page() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 800"
      preserveAspectRatio="xMidYMid slice"
      className="size-full"
    >
      <defs>
        <linearGradient id="terrace-morning" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dbe9ec" />
          <stop offset=".3" stopColor="#eef1e4" />
        </linearGradient>
        <linearGradient id="terrace-slope" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c3d3a6" />
          <stop offset="1" stopColor="#9db67c" />
        </linearGradient>
      </defs>
      <rect
        x="-1200"
        y="-800"
        width="2800"
        height="2400"
        fill="url(#terrace-morning)"
      />
      <path
        d="M-1200 150C-700 60-300 170-60 128S90 70 190 104 330 150 460 96 1100 60 1600 140V900H-1200Z"
        fill="#bfd3cf"
        opacity=".7"
      />
      <path
        d="M-1200 200C-700 150-260 200-40 170S130 130 230 158 400 180 520 150 1100 130 1600 190V900H-1200Z"
        fill="url(#terrace-slope)"
      />
      <g fill="none" stroke="#85a062" strokeWidth="5" opacity=".45">
        <path d="M-1200 640C-600 600-200 650 40 628S300 600 440 632 1000 600 1600 640" />
        <path d="M-1200 690C-600 660-200 700 60 676S300 664 440 688 1000 660 1600 700" />
        <path d="M-1200 740C-600 716-200 752 60 730S300 716 440 744 1000 710 1600 750" />
        <path d="M-1200 790C-600 770-200 800 60 780S300 770 440 794 1000 760 1600 800" />
      </g>
    </svg>
  );
}

export const world: TrialWorld = {
  id: "terrace",
  label: "棚田",
  Page,
  boardStyle: {
    backgroundColor: "transparent",
    boxShadow: "none",
  },
  Figure,
  padStyle: {
    "--bead-hollow": "#6b5232",
    "--bead-focus": "#fff6d8",
    backgroundImage: "linear-gradient(#7d6240, #96764f)",
    boxShadow:
      "0 0 0 3px #93ab5c, 0 0 0 5px #4d6632, inset 0 3px 5px rgb(50 35 10 / 0.5)",
  } as CSSProperties,
  Piece,
  clearMs: CLEAR_MS,
};
