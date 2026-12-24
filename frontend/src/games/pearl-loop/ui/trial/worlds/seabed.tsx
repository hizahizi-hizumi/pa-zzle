import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
import { getBendPath } from "@/games/pearl-loop/ui/trial/passage-shape";
import {
  createCrowdMotion,
  createRingOutline,
  easeInOut,
  fitLoopToRing,
  mixPoints,
} from "@/games/pearl-loop/ui/trial/ring-shape";
import type {
  TrialLoop,
  TrialPearl,
  TrialWorld,
} from "@/games/pearl-loop/ui/trial/trial-world";
import {
  paintSeabedGrid,
  paintSeabedGround,
  paintSeabedTray,
  seabedEdgeColors,
} from "@/games/pearl-loop/ui/trial/worlds/seabed-paint";

const PEARL_RADIUS = 0.36;
const WHIRL_DELAY_MS = 380;
const WHIRL_GATHER_MS = 1_000;
const WHIRL_MS = 2_300;
/** 渦が止まるまでに回る量。1周を 1 とする。 */
const WHIRL_TURN = 0.42;

function createWhirlOutline({ board: { columns, rows } }: TrialLoop) {
  const reachX = columns / 2 - 0.6;
  const reachY = Math.min(rows / 2 - 0.6, reachX * 1.18);
  return createRingOutline((angle) => ({
    x: columns / 2 + reachX * Math.sin(angle),
    y: rows / 2 - reachY * Math.cos(angle),
  }));
}

/** 光る水の帯。中ほどを明るい芯にせず、流れに沿った細い筋を並べて、管に見えないようにする。 */
const tideBands = [
  { width: 0.33, opacity: 0.16 },
  { width: 0.24, opacity: 0.42 },
  { width: 0.16, opacity: 0.55 },
] as const;

const tideStreaks = [
  { shift: -0.056, width: 0.026, opacity: 0.75, dashes: "0.42 0.23 0.18 0.31" },
  { shift: 0.004, width: 0.042, opacity: 0.95, dashes: "0.7 0.12 0.34 0.16" },
  { shift: 0.058, width: 0.024, opacity: 0.7, dashes: "0.27 0.35 0.5 0.2" },
] as const;

function renderTide(path: string, violated: boolean) {
  return (
    <>
      <path
        d={path}
        data-line
        stroke="#02202f"
        strokeOpacity={0.45}
        strokeWidth={0.29}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {tideBands.map(({ width, opacity }) => (
        <path
          key={width}
          d={path}
          data-line
          stroke={violated ? "#f0364c" : "#46c6d2"}
          strokeOpacity={opacity}
          strokeWidth={width}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ))}
      {tideStreaks.map(({ shift, width, opacity, dashes }) => (
        <path
          key={shift}
          d={path}
          data-line
          transform={`translate(${shift} ${shift})`}
          stroke={violated ? "#ffd0d4" : "#e2fffb"}
          strokeOpacity={opacity}
          strokeWidth={width}
          strokeDasharray={dashes}
          strokeLinecap="round"
          fill="none"
        />
      ))}
    </>
  );
}

function renderPearl({ pearl, center: { x, y }, state }: TrialPearl) {
  const lit = state === "satisfied" ? 1 : 0;
  const black = pearl === "black";
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle
        r={0.66}
        fill="url(#seabed-lamp)"
        opacity={lit}
        className="trial-state"
      />
      <circle
        r={0.62}
        fill="url(#seabed-warning)"
        opacity={state === "broken" ? 1 : 0}
        className="trial-state"
      />
      <ellipse
        cx={0.03}
        cy={0.13}
        rx={0.42}
        ry={0.37}
        fill="url(#seabed-shadow)"
      />
      <circle
        r={PEARL_RADIUS}
        fill={black ? "url(#seabed-black)" : "url(#seabed-white)"}
      />
      <circle
        r={PEARL_RADIUS}
        fill={black ? "url(#seabed-black-lit)" : "url(#seabed-white-lit)"}
        opacity={lit}
        className="trial-state"
      />
      <circle
        r={PEARL_RADIUS}
        fill="#f0142f"
        opacity={state === "broken" ? 0.46 : 0}
        className="trial-state"
      />
      <circle
        r={PEARL_RADIUS - 0.013}
        fill="none"
        stroke="url(#seabed-rim)"
        strokeWidth={0.028}
      />
      <ellipse
        cx={-0.06}
        cy={-0.2}
        rx={0.15}
        ry={0.075}
        transform="rotate(-14 -0.06 -0.2)"
        fill="url(#seabed-specular)"
      />
    </g>
  );
}

/** 潮は、白い真珠を透かしてまっすぐ抜け、黒い真珠には当たって、ふちを回り込む。 */
function renderPassage({
  pearl,
  center: { x, y },
  directions,
  violated,
}: TrialPearl) {
  const water = violated ? "#f0364c" : "#46c6d2";
  const light = violated ? "#ffc4ca" : "#e2fffb";
  const [first, second] = directions;
  if (first === undefined) {
    return null;
  }
  if (pearl === "white") {
    const ends = second === undefined ? [first] : directions;
    return ends.map((direction) => (
      <g key={`${direction.x} ${direction.y}`}>
        <path
          d={`M${x + direction.x * 0.35} ${y + direction.y * 0.35}L${x} ${y}`}
          stroke={water}
          strokeOpacity={0.5}
          strokeWidth={0.17}
          fill="none"
        />
        <path
          d={`M${x + direction.x * 0.35} ${y + direction.y * 0.35}L${x} ${y}`}
          stroke={light}
          strokeWidth={0.05}
          fill="none"
        />
      </g>
    ));
  }
  const bend = getBendPath({ x, y }, directions, PEARL_RADIUS + 0.015);
  if (bend === null) {
    return null;
  }
  return (
    <>
      <path
        d={bend}
        stroke={water}
        strokeOpacity={0.8}
        strokeWidth={0.17}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={bend}
        stroke={light}
        strokeWidth={0.045}
        strokeLinecap="round"
        fill="none"
      />
    </>
  );
}

function renderSwirl({ board: { columns, rows } }: TrialLoop) {
  const reach = columns / 2;
  const arms = [0, 72, 144, 216, 288];
  return (
    <g transform={`translate(${columns / 2} ${rows / 2}) scale(1 1.16)`}>
      <circle r={reach} fill="url(#seabed-whirl)" className="seabed-whirl" />
      <g className="seabed-swirl">
        {arms.map((turn) => (
          <g key={turn} transform={`rotate(${turn})`}>
            <path
              d={`M${reach * 0.86} 0A${reach * 0.8} ${reach * 0.8} 0 0 1 ${reach * 0.1} ${reach * 0.72}`}
              stroke="#bffcf6"
              strokeOpacity={0.55}
              strokeWidth={0.07}
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={`M${reach * 0.6} ${reach * 0.1}A${reach * 0.55} ${reach * 0.55} 0 0 1 ${reach * -0.06} ${reach * 0.44}`}
              stroke="#7deff0"
              strokeOpacity={0.5}
              strokeWidth={0.05}
              strokeLinecap="round"
              fill="none"
            />
            <path
              d={`M${reach * 0.3} ${reach * 0.06}A${reach * 0.28} ${reach * 0.28} 0 0 1 ${reach * -0.02} ${reach * 0.24}`}
              stroke="#d8fffb"
              strokeOpacity={0.45}
              strokeWidth={0.04}
              strokeLinecap="round"
              fill="none"
            />
          </g>
        ))}
      </g>
    </g>
  );
}

function renderCross({ x, y }: BoardPoint) {
  const path = `M${x - 0.09} ${y - 0.09}l0.18 0.18m0 -0.18l-0.18 0.18`;
  return (
    <>
      <path
        d={path}
        stroke="#042338"
        strokeOpacity={0.6}
        strokeWidth={0.1}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={path}
        stroke="#ffe3c4"
        strokeWidth={0.055}
        strokeLinecap="round"
        fill="none"
      />
    </>
  );
}

export const seabed: TrialWorld = {
  tone: "dark",
  groundTop: seabedEdgeColors.top,
  groundBottom: seabedEdgeColors.bottom,
  paintGround: paintSeabedGround,
  trayBleedPx: 16,
  paintTray: paintSeabedTray,
  paintGrid: paintSeabedGrid,
  veilColor: "#2f6f85",
  renderDefs: () => (
    <>
      <radialGradient
        id="seabed-white"
        cx="0.5"
        cy="0.5"
        r="0.54"
        fx="0.45"
        fy="0.24"
      >
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.4" stopColor="#e4eff2" />
        <stop offset="0.75" stopColor="#a9c3cf" />
        <stop offset="1" stopColor="#5d8499" />
      </radialGradient>
      <radialGradient
        id="seabed-white-lit"
        cx="0.5"
        cy="0.5"
        r="0.54"
        fx="0.45"
        fy="0.28"
      >
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.42" stopColor="#fffbe4" />
        <stop offset="0.78" stopColor="#f3e2a4" />
        <stop offset="1" stopColor="#c39c55" />
      </radialGradient>
      <radialGradient
        id="seabed-black"
        cx="0.5"
        cy="0.5"
        r="0.54"
        fx="0.45"
        fy="0.22"
      >
        <stop offset="0" stopColor="#5f7f92" />
        <stop offset="0.3" stopColor="#1b2d3d" />
        <stop offset="0.72" stopColor="#081019" />
        <stop offset="1" stopColor="#0c2434" />
      </radialGradient>
      <radialGradient id="seabed-black-lit" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0.45" stopColor="#0a1018" stopOpacity="0" />
        <stop offset="0.8" stopColor="#c08a35" stopOpacity="0.4" />
        <stop offset="1" stopColor="#ffe9ae" stopOpacity="0.95" />
      </radialGradient>
      <radialGradient id="seabed-specular">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.4" stopColor="#ffffff" stopOpacity="0.8" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="seabed-rim" x1="0.4" y1="0" x2="0.6" y2="1">
        <stop offset="0" stopColor="#d6f6ff" stopOpacity="0.7" />
        <stop offset="0.45" stopColor="#7fd6e4" stopOpacity="0.1" />
        <stop offset="1" stopColor="#7be4ec" stopOpacity="0.8" />
      </linearGradient>
      <radialGradient id="seabed-shadow">
        <stop offset="0.55" stopColor="#021421" stopOpacity="0.8" />
        <stop offset="1" stopColor="#021421" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="seabed-lamp">
        <stop offset="0.5" stopColor="#fff3c4" />
        <stop offset="0.64" stopColor="#ffe39a" stopOpacity="0.5" />
        <stop offset="1" stopColor="#ffdc8a" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="seabed-warning">
        <stop offset="0.56" stopColor="#ff2f48" />
        <stop offset="0.74" stopColor="#ff2f48" stopOpacity="0.6" />
        <stop offset="1" stopColor="#ff2f48" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="seabed-splash">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.35" stopColor="#c9fffb" stopOpacity="0.7" />
        <stop offset="1" stopColor="#4fe6ee" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="seabed-whirl">
        <stop offset="0" stopColor="#d6fff6" stopOpacity="0.85" />
        <stop offset="0.5" stopColor="#4fe0e4" stopOpacity="0.45" />
        <stop offset="1" stopColor="#1aa3c4" stopOpacity="0" />
      </radialGradient>
    </>
  ),
  renderThread: renderTide,
  renderErasing: (path) => (
    <path
      d={path}
      stroke="#d3fbff"
      strokeOpacity={0.75}
      strokeWidth={0.075}
      strokeDasharray="0 0.1667"
      strokeLinecap="round"
      fill="none"
    />
  ),
  renderTip: () => (
    <>
      <circle r={0.46} fill="url(#seabed-splash)" />
      <g fill="none" stroke="#e8ffff" strokeWidth={0.02}>
        <circle cx={0.24} cy={-0.24} r={0.05} />
        <circle cx={0.36} cy={0.16} r={0.035} />
        <circle cx={0.02} cy={0.32} r={0.04} />
      </g>
    </>
  ),
  renderWake: () => (
    <>
      <path
        stroke="#7ff4f6"
        strokeOpacity={0.45}
        strokeWidth={0.42}
        strokeLinecap="round"
        fill="none"
      />
      <path
        stroke="#ffffff"
        strokeOpacity={0.9}
        strokeWidth={0.12}
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  renderPearl,
  renderPassage,
  renderCross,
  renderKnot: ({ x, y }) => (
    <g transform={`translate(${x} ${y})`}>
      <circle r={0.4} fill="url(#seabed-warning)" opacity={0.75} />
      <circle r={0.17} fill="#d81b36" />
      <circle cx={-0.03} cy={-0.06} r={0.055} fill="#ffb3bb" />
    </g>
  ),
  tipReach: 0.46,
  threadSway: 0,
  finale: {
    durationMs: 2_800,
    createMotion(loop) {
      const outline = createWhirlOutline(loop);
      const distances = fitLoopToRing(loop, outline, 0);

      function getRatio(elapsedMs: number): number {
        return easeInOut((elapsedMs - WHIRL_DELAY_MS) / WHIRL_GATHER_MS);
      }

      const getPoints = createCrowdMotion(
        loop,
        function getTargets(elapsedMs) {
          const since = Math.max(0, elapsedMs - WHIRL_DELAY_MS);
          const turned =
            (1 - (1 - Math.min(1, since / WHIRL_MS)) ** 2) *
            WHIRL_TURN *
            outline.length;
          return mixPoints(
            loop.points,
            distances.map((distance) => outline.getPoint(distance + turned)),
            getRatio(elapsedMs),
          );
        },
        WHIRL_DELAY_MS + WHIRL_MS,
      );
      return function whirl(elapsedMs) {
        const ratio = getRatio(elapsedMs);
        return {
          points: ratio === 0 ? loop.points : getPoints(elapsedMs),
          cornerReach: 0.3 + 0.2 * ratio,
        };
      };
    },
    renderUnder: renderSwirl,
    renderScreen: () => (
      <div
        aria-hidden="true"
        className="seabed-daylight pointer-events-none absolute inset-x-0 -top-28 bottom-0 bg-[radial-gradient(ellipse_at_50%_50%,rgb(120_240_236/0.42),rgb(40_170_200/0.2)_45%,transparent_70%)] mix-blend-screen"
      />
    ),
  },
};
