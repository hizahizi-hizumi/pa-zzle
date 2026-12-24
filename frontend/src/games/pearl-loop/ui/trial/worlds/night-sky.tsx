import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
import { getBendPath } from "@/games/pearl-loop/ui/trial/passage-shape";
import type {
  TrialLoop,
  TrialPearl,
  TrialWorld,
} from "@/games/pearl-loop/ui/trial/trial-world";
import {
  nightSkyEdgeColors,
  paintNightSkyGround,
  paintNothing,
  paintStarChart,
} from "@/games/pearl-loop/ui/trial/worlds/night-sky-paint";

const PEARL_RADIUS = 0.36;
/** 糸を1周する光が着いた所で、星がいちばん明るくなる。 */
const LIGHT_ROUND_DELAY_MS = 330;
const LIGHT_ROUND_MS = 1_300;

/** 縦横に長く、中央が細い、4本の光の筋。 */
function getSpikes(reach: number, waist: number): string {
  return `M0 ${-reach}Q${waist} ${-waist} ${reach} 0Q${waist} ${waist} 0 ${reach}Q${-waist} ${waist} ${-reach} 0Q${-waist} ${-waist} 0 ${-reach}Z`;
}

/**
 * 光の筋。縦横に出すと、となりの星との間の光の糸に見えるので、斜めに出す。
 * 斜め隣の星との真ん中（0.707）の手前で消え、星どうしがつながって見えない。
 */
const RAYS =
  "M0 -0.055L0.64 0L0 0.055L-0.64 0ZM-0.055 0L0 0.64L0.055 0L0 -0.64Z";

function renderBeam(path: string, violated: boolean) {
  const strokes = violated
    ? ([
        ["#ff2f3f", 0.32, 0.16],
        ["#ff3f4e", 0.18, 0.4],
        ["#ffc4c4", 0.062, 1],
      ] as const)
    : ([
        ["#6f8dff", 0.32, 0.16],
        ["#7fa2ff", 0.17, 0.38],
        ["#f1f5ff", 0.06, 1],
      ] as const);
  return strokes.map(([color, width, opacity]) => (
    <path
      key={width}
      d={path}
      data-line
      stroke={color}
      strokeOpacity={opacity}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ));
}

function renderWhiteStar(lit: number, broken: number) {
  return (
    <>
      <g opacity={lit} className="trial-state">
        <circle r={0.72} fill="url(#night-sky-halo)" />
        <path d={RAYS} transform="rotate(45)" fill="url(#night-sky-ray)" />
      </g>
      <circle r={0.45} fill="url(#night-sky-dim)" opacity={1 - lit} />
      <circle r={PEARL_RADIUS} fill="url(#night-sky-white)" />
      <circle
        r={PEARL_RADIUS}
        fill="url(#night-sky-white-lit)"
        opacity={lit}
        className="trial-state"
      />
      <circle r={PEARL_RADIUS} fill="url(#night-sky-orient)" />
      <circle
        r={PEARL_RADIUS}
        fill="url(#night-sky-giant)"
        opacity={broken}
        className="trial-state"
      />
    </>
  );
}

/** 重い星は光を外へ出さず、まわりの光だけがふちに集まって見える。 */
function renderBlackStar(lit: number, broken: number) {
  return (
    <>
      <g opacity={lit} className="trial-state">
        <circle r={0.66} fill="url(#night-sky-corona)" />
        <path d={RAYS} transform="rotate(45)" fill="url(#night-sky-ray)" />
      </g>
      <circle r={PEARL_RADIUS + 0.03} fill="url(#night-sky-lens)" />
      <circle r={PEARL_RADIUS - 0.035} fill="url(#night-sky-black)" />
      {/* 磨いた粒の照り。無いと、板に開いた穴に見える。 */}
      <ellipse
        cx={-0.115}
        cy={-0.14}
        rx={0.105}
        ry={0.055}
        transform="rotate(-40 -0.115 -0.14)"
        fill="url(#night-sky-gloss)"
      />
      <path
        d="M0.225 0.075A0.24 0.24 0 0 1 0.06 0.23"
        stroke="#7d86c4"
        strokeOpacity={0.6}
        strokeWidth={0.022}
        strokeLinecap="round"
        fill="none"
      />
      <circle
        r={PEARL_RADIUS - 0.022}
        fill="none"
        stroke="url(#night-sky-ring)"
        strokeWidth={0.075}
        opacity={lit}
        className="trial-state"
      />
      <circle
        r={PEARL_RADIUS - 0.03}
        fill="#8c0a16"
        fillOpacity={0.72}
        stroke="#ff4a4a"
        strokeWidth={0.07}
        opacity={broken}
        className="trial-state"
      />
    </>
  );
}

function renderPearl({ pearl, center: { x, y }, state }: TrialPearl) {
  const lit = state === "satisfied" ? 1 : 0;
  const broken = state === "broken" ? 1 : 0;
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle
        r={0.64}
        fill="url(#night-sky-warning)"
        opacity={broken}
        className="trial-state"
      />
      {pearl === "white"
        ? renderWhiteStar(lit, broken)
        : renderBlackStar(lit, broken)}
    </g>
  );
}

/** 光は、白い星をまっすぐ貫き、黒い星のそばでは重さに引かれて曲がる。 */
function renderPassage({
  pearl,
  center,
  directions,
  state,
  violated,
}: TrialPearl) {
  const { x, y } = center;
  const reddened = violated || state === "broken";
  if (pearl === "white") {
    return directions.map((direction) => (
      <path
        key={`${direction.x} ${direction.y}`}
        d={`M${x + direction.x * 0.36} ${y + direction.y * 0.36}L${x} ${y}`}
        stroke={reddened ? "#ffd0ce" : "#7d98ff"}
        strokeOpacity={0.5}
        strokeWidth={0.05}
        fill="none"
      />
    ));
  }
  const bend = getBendPath(center, directions, PEARL_RADIUS + 0.045);
  return (
    bend && (
      <>
        <path
          d={bend}
          stroke={violated ? "#ff3f4e" : "#7fa2ff"}
          strokeOpacity={0.55}
          strokeWidth={0.17}
          strokeLinecap="round"
          fill="none"
        />
        <path
          d={bend}
          stroke={violated ? "#ffc4c4" : "#ffffff"}
          strokeWidth={0.07}
          strokeLinecap="round"
          fill="none"
        />
      </>
    )
  );
}

function renderCross({ x, y }: BoardPoint) {
  const path = `M${x - 0.09} ${y - 0.09}l0.18 0.18m0 -0.18l-0.18 0.18`;
  return (
    <>
      <path
        d={path}
        stroke="#05061a"
        strokeOpacity={0.8}
        strokeWidth={0.1}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={path}
        stroke="#e8d59c"
        strokeWidth={0.045}
        strokeLinecap="round"
        fill="none"
      />
    </>
  );
}

function renderTwinkles({ board, cells, points }: TrialLoop) {
  return cells.map(function renderTwinkle(cell, order) {
    const point = points[order];
    if (board.pearls[cell] === null || point === undefined) {
      return null;
    }
    const delay =
      LIGHT_ROUND_DELAY_MS + (order / cells.length) * LIGHT_ROUND_MS;
    return (
      <g key={cell} transform={`translate(${point.x} ${point.y})`}>
        <g
          className={
            board.pearls[cell] === "white" ? "night-sky-twinkle" : undefined
          }
          style={{ animationDelay: `${delay}ms` }}
        >
          {board.pearls[cell] === "white" ? (
            <>
              <circle r={0.8} fill="url(#night-sky-halo)" />
              <path d={RAYS} transform="rotate(45)" fill="#ffffff" />
              <circle r={PEARL_RADIUS + 0.05} fill="#ffffff" />
            </>
          ) : (
            <circle
              r={0.47}
              fill="none"
              stroke="#f6f0ff"
              strokeWidth={0.13}
              className="night-sky-flash"
              style={{ animationDelay: `${delay}ms` }}
            />
          )}
        </g>
      </g>
    );
  });
}

export const nightSky: TrialWorld = {
  tone: "dark",
  groundTop: nightSkyEdgeColors.top,
  groundBottom: nightSkyEdgeColors.bottom,
  paintGround: paintNightSkyGround,
  trayBleedPx: 10,
  paintTray: paintNothing,
  paintGrid: paintStarChart,
  veilColor: "#12174a",
  renderDefs: () => (
    <>
      <radialGradient id="night-sky-white">
        <stop offset="0" stopColor="#f3f1fa" />
        <stop offset="0.5" stopColor="#bfc2de" />
        <stop offset="1" stopColor="#5f669f" />
      </radialGradient>
      <radialGradient id="night-sky-white-lit">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.55" stopColor="#fbfcff" />
        <stop offset="1" stopColor="#b9caff" />
      </radialGradient>
      <radialGradient id="night-sky-dim">
        <stop offset="0.7" stopColor="#8f99dd" stopOpacity="0.5" />
        <stop offset="1" stopColor="#8f99dd" stopOpacity="0" />
      </radialGradient>
      <radialGradient
        id="night-sky-ray"
        gradientUnits="userSpaceOnUse"
        cx={0}
        cy={0}
        r={0.64}
      >
        <stop offset="0.56" stopColor="#ffffff" />
        <stop offset="0.76" stopColor="#dbe5ff" stopOpacity="0.8" />
        <stop offset="1" stopColor="#a9beff" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="night-sky-halo">
        <stop offset="0.44" stopColor="#dbe4ff" stopOpacity="0.95" />
        <stop offset="0.62" stopColor="#86a2ff" stopOpacity="0.46" />
        <stop offset="1" stopColor="#6a86ff" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="night-sky-lens">
        <stop offset="0.8" stopColor="#aeb6e6" stopOpacity="0" />
        <stop offset="0.87" stopColor="#c6cdf4" stopOpacity="0.95" />
        <stop offset="1" stopColor="#7f8bd0" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="night-sky-corona">
        <stop offset="0.5" stopColor="#d9c4ff" stopOpacity="0.95" />
        <stop offset="0.68" stopColor="#9a78f0" stopOpacity="0.5" />
        <stop offset="1" stopColor="#8660e6" stopOpacity="0" />
      </radialGradient>
      <radialGradient
        id="night-sky-black"
        cx="0.5"
        cy="0.5"
        r="0.52"
        fx="0.36"
        fy="0.3"
      >
        <stop offset="0" stopColor="#3a3f66" />
        <stop offset="0.45" stopColor="#12142c" />
        <stop offset="1" stopColor="#03030d" />
      </radialGradient>
      <radialGradient id="night-sky-gloss">
        <stop offset="0" stopColor="#eef1ff" />
        <stop offset="0.45" stopColor="#c3caf2" stopOpacity="0.75" />
        <stop offset="1" stopColor="#c3caf2" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="night-sky-ring" x1="0.1" y1="0.9" x2="0.8" y2="0.1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.5" stopColor="#ded0ff" />
        <stop offset="1" stopColor="#a98cff" />
      </linearGradient>
      <radialGradient id="night-sky-orient" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0.45" stopColor="#ffd6ea" stopOpacity="0" />
        <stop offset="0.72" stopColor="#ffd0e4" stopOpacity="0.38" />
        <stop offset="0.9" stopColor="#bff0ff" stopOpacity="0.4" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0.55" />
      </radialGradient>
      <radialGradient id="night-sky-giant">
        <stop offset="0" stopColor="#ffb09a" />
        <stop offset="0.55" stopColor="#f0413c" />
        <stop offset="1" stopColor="#a30f1c" />
      </radialGradient>
      <radialGradient id="night-sky-warning">
        <stop offset="0.5" stopColor="#ff3640" stopOpacity="0.9" />
        <stop offset="1" stopColor="#ff3640" stopOpacity="0" />
      </radialGradient>
    </>
  ),
  renderThread: renderBeam,
  renderErasing: (path) => (
    <path
      d={path}
      stroke="#c5d2ff"
      strokeOpacity={0.75}
      strokeWidth={0.06}
      strokeDasharray="0 0.1667"
      strokeLinecap="round"
      fill="none"
    />
  ),
  renderTip: () => (
    <>
      <circle r={0.55} fill="url(#night-sky-halo)" />
      <path d={getSpikes(0.62, 0.05)} fill="#ffffff" />
      <circle r={0.09} fill="#ffffff" />
    </>
  ),
  renderWake: () => (
    <>
      <path
        stroke="#8fabff"
        strokeOpacity={0.5}
        strokeWidth={0.3}
        strokeLinecap="round"
        fill="none"
      />
      <path
        stroke="#ffffff"
        strokeWidth={0.1}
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
      <circle r={0.45} fill="url(#night-sky-warning)" />
      <circle r={0.16} fill="url(#night-sky-giant)" />
    </g>
  ),
  tipReach: 0.62,
  threadSway: 0,
  finale: {
    durationMs: 2_800,
    renderOnThread: ({ path }) => (
      <path
        d={path}
        pathLength={100}
        stroke="#ffffff"
        strokeWidth={0.17}
        strokeDasharray="9 91"
        strokeLinecap="round"
        fill="none"
        className="night-sky-gleam"
      />
    ),
    renderOver: renderTwinkles,
    renderScreen: () => (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-clip"
      >
        <div className="night-sky-meteor absolute top-[6%] left-[78%] h-[3px] w-40 origin-left rotate-[152deg] rounded-full bg-[linear-gradient(90deg,transparent,rgb(190_208_255/0.7)_60%,white)]" />
      </div>
    ),
  },
};
