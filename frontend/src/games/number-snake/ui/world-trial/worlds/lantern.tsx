import type { CSSProperties } from "react";

import type {
  TrialCell,
  TrialFigureProps,
  TrialPieceProps,
  TrialWorld,
} from "@/games/number-snake/ui/world-trial/trial-world";

/** 完成の灯が、1番から最後の提灯まで走り切るまで。 */
const RUN_MS = 1150;
const CLEAR_MS = 1950;

const INK = "#26140c";
const ALERT = "#b3130f";
const RING = "#a8f0ee";

const css = `
.lantern-soft{transition:opacity 260ms ease-out}
.lantern-hang{animation:lantern-hang 280ms cubic-bezier(.3,1.5,.5,1) backwards;transform-origin:0 -44px}
.lantern-tie{animation:lantern-tie 260ms ease-out backwards}
.lantern-run{animation:lantern-run 240ms ease-out backwards}
.lantern-flare{opacity:0;animation:lantern-flare 520ms ease-out}
.lantern-night{animation:lantern-run 620ms ease-out ${RUN_MS}ms backwards}
.lantern-sway{animation:lantern-sway 300ms ease-out;transform-origin:0 -44px}
@keyframes lantern-hang{0%{transform:translateY(-13px) rotate(-7deg);opacity:.2}55%{transform:translateY(2px) rotate(3deg);opacity:1}100%{transform:none}}
@keyframes lantern-tie{from{transform:scaleX(0)}}
@keyframes lantern-run{from{opacity:0}}
@keyframes lantern-flare{0%{opacity:0;transform:scale(.6)}30%{opacity:.62;transform:scale(1)}100%{opacity:0;transform:scale(1.35)}}
@keyframes lantern-sway{0%{transform:none}40%{transform:rotate(-4deg) scale(1.06)}100%{transform:none}}
@media (prefers-reduced-motion:reduce){
.lantern-hang,.lantern-tie,.lantern-run,.lantern-flare,.lantern-night,.lantern-sway{animation:none}
.lantern-soft{transition:none}}
`;

const ROUND = "M-19-34C-47-31-47 31-19 34H19C47 31 47-31 19-34Z";
const LONG = "M-26-37C-45-31-45 31-26 37H26C45 31 45-31 26-37Z";

/** つながった並びが長いほど明るい。1つだけなら灯はともらない。 */
function getGlow(length: number): number {
  return length < 2 ? 0 : Math.min(1, 0.36 + (length - 2) / 22);
}

function Defs() {
  const papers = {
    "round-dim": ["#efe9e6", "#d9d0d2", "#aca3b2"],
    "round-lit": ["#fffbe6", "#ffe9a8", "#f7b95a"],
    "long-dim": ["#e6cdb2", "#d3b498", "#a58986"],
    "long-lit": ["#ffdc8c", "#ffb84e", "#e8842a"],
    "round-red": ["#fffaf2", "#ffece0", "#f7c2b2"],
    "long-red": ["#e0483f", "#b92426", "#80131b"],
  };
  return (
    <defs>
      {Object.entries(papers).map(([id, [core, middle, edge]]) => (
        <radialGradient
          key={id}
          id={`lantern-paper-${id}`}
          cx=".5"
          cy=".54"
          r=".62"
        >
          <stop offset="0" stopColor={core} />
          <stop offset=".55" stopColor={middle} />
          <stop offset="1" stopColor={edge} />
        </radialGradient>
      ))}
      <linearGradient id="lantern-lacquer" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#1b1216" />
        <stop offset=".3" stopColor="#5a4146" />
        <stop offset=".55" stopColor="#2a1c20" />
        <stop offset="1" stopColor="#120b0e" />
      </linearGradient>
      <radialGradient id="lantern-halo">
        <stop offset=".3" stopColor="#ffb347" stopOpacity=".62" />
        <stop offset=".62" stopColor="#ff9438" stopOpacity=".2" />
        <stop offset="1" stopColor="#ff8a3c" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="lantern-burst">
        <stop offset=".1" stopColor="#fffbe0" stopOpacity=".95" />
        <stop offset=".5" stopColor="#ffd880" stopOpacity=".6" />
        <stop offset="1" stopColor="#ffb347" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="lantern-peg" cx=".36" cy=".3" r=".75">
        <stop offset="0" stopColor="#e2b98a" />
        <stop offset=".5" stopColor="#a3714e" />
        <stop offset="1" stopColor="#5d3a34" />
      </radialGradient>
      <linearGradient id="lantern-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#262a4d" />
        <stop offset=".55" stopColor="#3d3459" />
        <stop offset="1" stopColor="#63405c" />
      </linearGradient>
      <radialGradient id="lantern-festival" cx=".5" cy=".62" r=".8">
        <stop offset="0" stopColor="#c4653a" stopOpacity=".95" />
        <stop offset=".6" stopColor="#7d3a48" stopOpacity=".85" />
        <stop offset="1" stopColor="#38234e" stopOpacity=".7" />
      </radialGradient>
      {["dim", "lit", "red"].map((tone) => (
        <g key={tone}>
          <g id={`lantern-round-${tone}`}>
            <path d={ROUND} fill={`url(#lantern-paper-round-${tone})`} />
            <path
              d="M-32-22Q0-19 32-22M-38-11Q0-8 38-11M-40 0Q0 3 40 0M-38 11Q0 14 38 11M-32 22Q0 25 32 22"
              fill="none"
              stroke="#7a3d14"
              strokeOpacity=".26"
              strokeWidth="1.6"
            />
            <rect
              x="-21"
              y="-40"
              width="42"
              height="8"
              rx="2.5"
              fill="url(#lantern-lacquer)"
            />
            <rect
              x="-21"
              y="32"
              width="42"
              height="8"
              rx="2.5"
              fill="url(#lantern-lacquer)"
            />
          </g>
          <g id={`lantern-long-${tone}`}>
            <path d={LONG} fill={`url(#lantern-paper-long-${tone})`} />
            <path
              d="M-39-13Q0-10 39-13M-40 0Q0 3 40 0M-39 13Q0 16 39 13"
              fill="none"
              stroke="#5b2508"
              strokeOpacity=".24"
              strokeWidth="1.6"
            />
            <path
              d="M-30-34.5Q-35-31-37-23.5Q0-19 37-23.5Q35-31 30-34.5ZM-30 34.5Q-35 31-37 23.5Q0 28 37 23.5Q35 31 30 34.5Z"
              fill={tone === "red" ? "#5c0d16" : "#2b3d74"}
            />
            {[-44, 34].map((y) => (
              <rect
                key={y}
                x="-29"
                y={y}
                width="58"
                height="10"
                rx="3"
                fill="url(#lantern-lacquer)"
              />
            ))}
            <path d="M-28-34H28M-28 34H28" stroke="#e3b25a" strokeWidth="1.8" />
          </g>
        </g>
      ))}
      {[
        { id: "lantern-twist", light: "#ffd98d", dark: "#b9682a" },
        { id: "lantern-twist-bright", light: "#fff6cf", dark: "#f0a848" },
      ].map(({ id, light, dark }) => (
        <pattern
          key={id}
          id={id}
          width="11"
          height="20"
          y="-10"
          patternUnits="userSpaceOnUse"
        >
          <rect width="11" height="20" fill={light} />
          <path
            d="M-9 20C-2 15-5 5 2 0M2 20C9 15 6 5 13 0M13 20C20 15 17 5 24 0"
            fill="none"
            stroke={dark}
            strokeWidth="2.6"
          />
        </pattern>
      ))}
      <linearGradient id="lantern-round-shade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#5b2508" stopOpacity=".55" />
        <stop offset=".3" stopColor="#5b2508" stopOpacity="0" />
        <stop offset=".65" stopColor="#5b2508" stopOpacity="0" />
        <stop offset="1" stopColor="#5b2508" stopOpacity=".6" />
      </linearGradient>
      <filter id="lantern-spill" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="22" />
      </filter>
      <g id="lantern-hook">
        <circle r="30" fill="#161531" fillOpacity=".3" />
        <ellipse cx="2" cy="5" rx="12" ry="11" fill="#0f0d22" opacity=".5" />
        <circle r="11" fill="url(#lantern-peg)" />
        <circle r="4.6" fill="none" stroke="#54342e" strokeOpacity=".55" />
      </g>
    </defs>
  );
}

function getOutline(given: boolean): string {
  return given
    ? "M-30-48H30C52-38 52 38 30 48H-30C-52 38-52-38-30-48Z"
    : "M-22-45H22C58-36 58 36 22 45H-22C-58 36-58-36-22-45Z";
}

function Lantern({
  number,
  given,
  glow,
  separated,
  ringed,
}: {
  number: number;
  given: boolean;
  glow: number;
  separated: boolean;
  ringed: boolean;
}) {
  const shape = `#lantern-${given ? "long" : "round"}`;
  return (
    <>
      <use href={`${shape}-${separated ? "red" : "dim"}`} />
      {separated && !given && (
        <path d={ROUND} fill="none" stroke="#d8231d" strokeWidth="7" />
      )}
      {!separated && (
        <use
          href={`${shape}-lit`}
          className="lantern-soft"
          opacity={glow === 0 ? 0 : 0.6 + glow * 0.4}
        />
      )}
      {ringed && (
        <path d={getOutline(given)} fill="none" stroke={RING} strokeWidth="5" />
      )}
      <text
        dy=".355em"
        fontSize={47}
        fontWeight={700}
        letterSpacing="-1"
        textAnchor="middle"
        fill={separated ? (given ? "#fff" : ALERT) : INK}
      >
        {number}
      </text>
    </>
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
  const getLevel = (number: number) =>
    getGlow(strandLengthByNumber.get(number) ?? 1);
  const joined = links.flatMap(({ number, state }) => {
    const from = cells.get(number);
    const to = cells.get(number + 1);
    return state === "connected" && from && to ? [{ number, from, to }] : [];
  });
  const middles = joined.map(
    ({ from, to }) => `${from.x + to.x}:${from.y + to.y}`,
  );
  return (
    <>
      <style>{css}</style>
      <Defs />
      {completed && (
        <rect
          width={wide}
          height={wide}
          rx={size * 5}
          fill="#ffb75c"
          filter="url(#lantern-spill)"
          className={clearing ? "lantern-night" : undefined}
        />
      )}
      <rect width={wide} height={wide} rx={size * 5} fill="url(#lantern-sky)" />
      {completed && (
        <rect
          width={wide}
          height={wide}
          rx={size * 5}
          fill="url(#lantern-festival)"
          className={clearing ? "lantern-night" : undefined}
        />
      )}
      {emptyCells.map(({ row, column, x, y }) => (
        <use key={`${row}:${column}`} href="#lantern-hook" x={x} y={y} />
      ))}
      <clipPath id="lantern-frame">
        <rect width={wide} height={wide} rx={size * 5} />
      </clipPath>
      <g clipPath="url(#lantern-frame)">
        {list.map(({ number, x, y }) => (
          <circle
            key={number}
            cx={x}
            cy={y}
            r={78}
            fill="url(#lantern-halo)"
            className="lantern-soft"
            opacity={getLevel(number) * 0.9}
          />
        ))}
      </g>
      {joined.map(({ number, from, to }, index) => (
        <Rope
          key={number}
          from={from}
          to={to}
          glow={getLevel(number)}
          crossed={middles.some(
            (middle, other) => other !== index && middle === middles[index],
          )}
          tying={linkedNow.has(number) && !completed}
          bright={completed}
          arrivalMs={clearing ? getArrivalMs(number + 0.5) : null}
        />
      ))}
      {list.map(({ number, x, y, given, separated, ringed }) => (
        <g key={number} transform={`translate(${x} ${y})`}>
          <g
            className={
              clearing
                ? "lantern-sway"
                : placedNow.has(number) && !completed
                  ? "lantern-hang"
                  : undefined
            }
            style={
              clearing
                ? { animationDelay: `${getArrivalMs(number)}ms` }
                : undefined
            }
          >
            <Lantern
              number={number}
              given={given}
              glow={getLevel(number)}
              separated={separated}
              ringed={ringed}
            />
            {clearing && (
              <circle
                r={62}
                fill="url(#lantern-burst)"
                className="lantern-flare"
                style={{ animationDelay: `${getArrivalMs(number)}ms` }}
              />
            )}
          </g>
        </g>
      ))}
    </>
  );
}

function Rope({
  from,
  to,
  glow,
  crossed,
  tying,
  bright,
  arrivalMs,
}: {
  from: TrialCell;
  to: TrialCell;
  glow: number;
  /** ほかの綱と斜めに交わるか。下を通る綱も追えるよう、交わる綱は両方細くする。 */
  crossed: boolean;
  tying: boolean;
  bright: boolean;
  arrivalMs: number | null;
}) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const casing = crossed ? 14 : 17;
  const scale = crossed ? 0.62 : 0.74 + glow * 0.3;
  const bar = { width: length, y: -10, height: 20 };
  return (
    <g
      transform={`translate(${from.x} ${from.y}) rotate(${angle}) scale(1 ${scale})`}
    >
      <g className={tying ? "lantern-tie" : undefined}>
        <rect width={length} y={-casing} height={casing * 2} fill="#1c1834" />
        <rect {...bar} fill="url(#lantern-twist)" />
        {bright && (
          <rect
            {...bar}
            fill="url(#lantern-twist-bright)"
            className={arrivalMs === null ? undefined : "lantern-run"}
            style={
              arrivalMs === null
                ? undefined
                : { animationDelay: `${arrivalMs}ms` }
            }
          />
        )}
        <rect {...bar} fill="url(#lantern-round-shade)" />
      </g>
    </g>
  );
}

function Piece({ number, selected }: TrialPieceProps) {
  return (
    <g transform={`translate(50 50) scale(${selected ? 1.06 : 0.98})`}>
      {selected && <circle r={66} fill="url(#lantern-halo)" />}
      <Lantern
        number={number}
        given={false}
        glow={selected ? 1 : 0}
        separated={false}
        ringed={selected}
      />
    </g>
  );
}

/** 夕暮れの空と、祭りの広場を囲む山と屋根の影。 */
function Page() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 800"
      preserveAspectRatio="xMidYMax slice"
      className="size-full"
    >
      <defs>
        <linearGradient id="lantern-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset=".3" stopColor="#d5d0de" />
          <stop offset=".62" stopColor="#e3cdcf" />
          <stop offset=".84" stopColor="#ecbfa6" />
          <stop offset="1" stopColor="#dd9e88" />
        </linearGradient>
      </defs>
      <rect
        x="-1200"
        y="-800"
        width="2800"
        height="1600"
        fill="url(#lantern-dusk)"
      />
      <path
        d="M-1200 720C-900 640-600 690-360 684S-40 668 70 690 250 716 330 700 480 660 640 684 1200 640 1600 700V800H-1200Z"
        fill="#bb8a92"
        opacity=".6"
      />
      <path
        d="M-1200 760C-800 716-300 742-80 732S120 722 220 740 380 756 480 740 1100 716 1600 750V800H-1200Z"
        fill="#8a6480"
        opacity=".8"
      />
    </svg>
  );
}

export const world: TrialWorld = {
  id: "lantern",
  label: "提灯",
  Page,
  boardStyle: {
    "--bead-focus": "#fff6d8",
    backgroundColor: "#3d3459",
    boxShadow:
      "0 0 0 3px #5b3a35, 0 0 0 4px #c89a5c, 0 8px 22px rgb(60 25 45 / 0.45)",
  } as CSSProperties,
  Figure,
  padStyle: {
    "--bead-hollow": "#1b1937",
    "--bead-focus": "#fff6d8",
    backgroundImage: "linear-gradient(#2b2a4c, #4d385a)",
    boxShadow:
      "0 0 0 2px #5b3a35, 0 0 0 3px #c89a5c, 0 4px 12px rgb(60 25 45 / 0.35)",
  } as CSSProperties,
  Piece,
  clearMs: CLEAR_MS,
};
