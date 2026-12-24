import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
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
  atelierEdgeColors,
  paintAtelierGrid,
  paintAtelierGround,
  paintAtelierLinedTray,
} from "@/games/pearl-loop/ui/trial/worlds/atelier-paint";

const PEARL_RADIUS = 0.36;
/** 真珠の縁の内側に見える、穴の口までの長さ。 */
const HOLE_REACH = 0.275;
const CLASP_GAP = 0.62;
const GATHER_DELAY_MS = 420;
const GATHER_MS = 950;
const CLASP_MS = GATHER_DELAY_MS + GATHER_MS;
const SHINE_ROUND_MS = 850;

function createNecklaceOutline({ board: { columns, rows } }: TrialLoop) {
  return createRingOutline((angle) => ({
    x:
      columns / 2 +
      (columns / 2 - 0.55) * Math.sin(angle) * (1 - 0.14 * Math.cos(angle)),
    y: rows / 2 - (rows / 2 - 0.55) * Math.cos(angle),
  }));
}

function getNecklacePoints(loop: TrialLoop): BoardPoint[] {
  const outline = createNecklaceOutline(loop);
  return fitLoopToRing(loop, outline, CLASP_GAP).map(outline.getPoint);
}

const laidSilk = {
  shade: "#a88d5c",
  body: "#e9d7ab",
  face: "#f6e9c6",
  twist: "#fffaea",
} as const;

const violatedSilk = {
  shade: "#8f1226",
  body: "#f0364f",
  face: "#ff6275",
  twist: "#ff9aa6",
} as const;

function renderSilk(path: string, violated: boolean) {
  const silk = violated ? violatedSilk : laidSilk;
  return (
    <>
      <path
        d={path}
        data-line
        transform="translate(0.035 0.055)"
        stroke="#050816"
        strokeOpacity={0.55}
        strokeWidth={0.12}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={path}
        data-line
        stroke={silk.shade}
        strokeWidth={0.112}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={path}
        data-line
        transform="translate(-0.01 -0.014)"
        stroke={silk.body}
        strokeWidth={0.076}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={path}
        data-line
        transform="translate(-0.012 -0.016)"
        stroke={silk.twist}
        strokeWidth={0.06}
        strokeDasharray="0.03 0.055"
        fill="none"
      />
    </>
  );
}

function renderPearl({ pearl, center: { x, y }, state }: TrialPearl) {
  const polished = state === "satisfied" ? 1 : 0;
  const black = pearl === "black";
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle
        r={0.62}
        fill="url(#atelier-lamplight)"
        opacity={polished}
        className="trial-state"
      />
      <circle
        r={0.6}
        fill="url(#atelier-warning)"
        opacity={state === "broken" ? 1 : 0}
        className="trial-state"
      />
      <ellipse
        cx={0.075}
        cy={0.105}
        rx={0.42}
        ry={0.4}
        fill="url(#atelier-shadow)"
      />
      {black && <circle r={0.47} fill="url(#atelier-black-sheen)" />}
      <circle
        r={PEARL_RADIUS}
        fill={black ? "url(#atelier-black)" : "url(#atelier-white)"}
      />
      <circle
        r={PEARL_RADIUS}
        fill={black ? "url(#atelier-black-orient)" : "url(#atelier-orient)"}
      />
      <circle
        r={PEARL_RADIUS}
        fill={black ? "url(#atelier-black-haze)" : "url(#atelier-haze)"}
        opacity={1 - polished}
        className="trial-state"
      />
      <circle
        r={PEARL_RADIUS}
        fill="#e0102c"
        opacity={state === "broken" ? (black ? 0.5 : 0.42) : 0}
        className="trial-state"
      />
      <circle
        r={PEARL_RADIUS - 0.012}
        fill="none"
        stroke={black ? "url(#atelier-black-bounce)" : "url(#atelier-bounce)"}
        strokeWidth={black ? 0.036 : 0.024}
      />
      <ellipse
        cx={-0.12}
        cy={-0.145}
        rx={0.12}
        ry={0.085}
        transform="rotate(-40 -0.12 -0.145)"
        fill="url(#atelier-specular)"
        opacity={polished || black ? 1 : 0.62}
        className="trial-state"
      />
      <g opacity={polished} className="trial-state">
        <ellipse
          cx={-0.125}
          cy={-0.15}
          rx={0.062}
          ry={0.042}
          transform="rotate(-40 -0.125 -0.15)"
          fill="#ffffff"
        />
      </g>
    </g>
  );
}

function renderHole(
  { x, y }: BoardPoint,
  direction: BoardPoint,
  silk: { shade: string; face: string } | null,
) {
  const angle = (Math.atan2(direction.y, direction.x) * 180) / Math.PI;
  return (
    <g
      key={`${direction.x} ${direction.y}`}
      transform={`translate(${x} ${y}) rotate(${angle}) translate(${HOLE_REACH} 0)`}
    >
      <ellipse rx={0.034} ry={0.078} fill="#1b1020" opacity={0.85} />
      {silk && (
        <>
          <path
            d="M0 0H0.11"
            stroke={silk.shade}
            strokeWidth={0.112}
            fill="none"
          />
          <path
            d="M0 -0.012H0.11"
            stroke={silk.face}
            strokeWidth={0.066}
            fill="none"
          />
        </>
      )}
    </g>
  );
}

/** 白い真珠は、中を抜ける糸が透けて見える。黒い真珠は、糸を表で折り返して留める。 */
function renderPassage({ pearl, center, directions, violated }: TrialPearl) {
  const silk = violated ? violatedSilk : laidSilk;
  const [first, second] = directions;
  if (first === undefined) {
    return null;
  }
  const opposite = { x: -first.x, y: -first.y };
  const turned =
    second !== undefined && first.x * second.x + first.y * second.y === 0;
  const { x, y } = center;
  const fold =
    second &&
    `M${x + first.x * 0.4} ${y + first.y * 0.4}L${x + first.x * 0.06} ${y + first.y * 0.06}Q${x} ${y} ${x + second.x * 0.06} ${y + second.y * 0.06}L${x + second.x * 0.4} ${y + second.y * 0.4}`;
  if (pearl === "black" && turned && directions.length === 2) {
    return (
      <>
        <path
          d={fold}
          transform="translate(0.025 0.04)"
          stroke="#000000"
          strokeOpacity={0.6}
          strokeWidth={0.12}
          fill="none"
        />
        <path d={fold} stroke={silk.shade} strokeWidth={0.112} fill="none" />
        <path
          d={fold}
          transform="translate(-0.01 -0.014)"
          stroke={silk.body}
          strokeWidth={0.076}
          fill="none"
        />
        <path
          d={fold}
          transform="translate(-0.012 -0.016)"
          stroke={silk.twist}
          strokeWidth={0.06}
          strokeDasharray="0.03 0.055"
          fill="none"
        />
      </>
    );
  }
  return (
    <>
      {pearl === "white" && !turned && (
        <path
          d={`M${x + first.x * HOLE_REACH} ${y + first.y * HOLE_REACH}L${x - first.x * HOLE_REACH} ${y - first.y * HOLE_REACH}`}
          stroke={violated ? "#c3142e" : "#c08a3e"}
          strokeOpacity={0.3}
          strokeWidth={0.07}
          fill="none"
        />
      )}
      {directions.map((direction) => renderHole(center, direction, silk))}
      {pearl === "white" &&
        second === undefined &&
        renderHole(center, opposite, null)}
    </>
  );
}

function renderClasp(loop: TrialLoop) {
  const { x, y } = createNecklaceOutline(loop).getPoint(0);
  const half = "M0 -0.13H0.15A0.13 0.13 0 0 1 0.15 0.13H0Z";
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="atelier-clasp-right">
        <path
          d={half}
          fill="url(#atelier-gold)"
          stroke="#6b4410"
          strokeWidth={0.018}
        />
      </g>
      <g className="atelier-clasp-left">
        <path
          d={half}
          transform="scale(-1 1)"
          fill="url(#atelier-gold)"
          stroke="#6b4410"
          strokeWidth={0.018}
        />
      </g>
    </g>
  );
}

function renderFinale(loop: TrialLoop) {
  const points = getNecklacePoints(loop);
  const outline = createNecklaceOutline(loop);
  const pearls = points
    .filter((_, order) => loop.board.pearls[loop.cells[order] ?? 0] !== null)
    .map((point) => ({ point, angle: getAngleFromTop(point, loop) }));
  return (
    <>
      {renderClasp(loop)}
      {[{ point: outline.getPoint(0), angle: 0 }, ...pearls].map(
        ({ point: { x, y }, angle }) => (
          <g key={`${x} ${y}`} transform={`translate(${x - 0.12} ${y - 0.14})`}>
            <path
              d="M0 -0.42Q0.03 -0.03 0.42 0Q0.03 0.03 0 0.42Q-0.03 0.03 -0.42 0Q-0.03 -0.03 0 -0.42Z"
              fill="#fff6de"
              className="atelier-glint"
              style={{
                animationDelay: `${CLASP_MS + 130 + angle * SHINE_ROUND_MS}ms`,
              }}
            />
          </g>
        ),
      )}
    </>
  );
}

/** いちばん上を 0、時計回りに1周して 1 とする。 */
function getAngleFromTop(
  { x, y }: BoardPoint,
  { board: { columns, rows } }: TrialLoop,
): number {
  const turn = Math.atan2(x - columns / 2, rows / 2 - y) / (Math.PI * 2);
  return turn < 0 ? turn + 1 : turn;
}

export const atelier: TrialWorld = {
  tone: "dark",
  groundTop: atelierEdgeColors.top,
  groundBottom: atelierEdgeColors.bottom,
  paintGround: paintAtelierGround,
  trayBleedPx: 34,
  paintTray: paintAtelierLinedTray,
  paintGrid: paintAtelierGrid,
  veilColor: "#1f2a5c",
  renderDefs: () => (
    <>
      <radialGradient
        id="atelier-white"
        cx="0.5"
        cy="0.5"
        r="0.53"
        fx="0.35"
        fy="0.31"
      >
        <stop offset="0" stopColor="#fffefa" />
        <stop offset="0.38" stopColor="#f8eee4" />
        <stop offset="0.72" stopColor="#dccbc6" />
        <stop offset="0.92" stopColor="#a596a8" />
        <stop offset="1" stopColor="#7f789e" />
      </radialGradient>
      <radialGradient id="atelier-orient" cx="0.66" cy="0.68" r="0.4">
        <stop offset="0" stopColor="#ffd3dc" stopOpacity="0.55" />
        <stop offset="0.6" stopColor="#c9f0e0" stopOpacity="0.28" />
        <stop offset="1" stopColor="#c9f0e0" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="atelier-haze" cx="0.42" cy="0.4" r="0.6">
        <stop offset="0" stopColor="#c4b9b6" stopOpacity="0.28" />
        <stop offset="1" stopColor="#4d4766" stopOpacity="0.62" />
      </radialGradient>
      <radialGradient
        id="atelier-black"
        cx="0.5"
        cy="0.5"
        r="0.53"
        fx="0.35"
        fy="0.31"
      >
        <stop offset="0" stopColor="#8fa09f" />
        <stop offset="0.25" stopColor="#3d4a50" />
        <stop offset="0.68" stopColor="#12171d" />
        <stop offset="0.9" stopColor="#07090d" />
        <stop offset="1" stopColor="#1c2440" />
      </radialGradient>
      <radialGradient id="atelier-black-orient" cx="0.64" cy="0.68" r="0.4">
        <stop offset="0" stopColor="#3f8f7a" stopOpacity="0.6" />
        <stop offset="0.6" stopColor="#7a3f82" stopOpacity="0.36" />
        <stop offset="1" stopColor="#7a3f82" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="atelier-black-haze" cx="0.42" cy="0.4" r="0.6">
        <stop offset="0" stopColor="#3a414c" stopOpacity="0.6" />
        <stop offset="1" stopColor="#10131c" stopOpacity="0.4" />
      </radialGradient>
      <radialGradient id="atelier-specular">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="atelier-bounce" x1="0.15" y1="0.1" x2="0.9" y2="0.95">
        <stop offset="0.45" stopColor="#8ea2ff" stopOpacity="0" />
        <stop offset="1" stopColor="#a9b8ff" stopOpacity="0.85" />
      </linearGradient>
      <linearGradient
        id="atelier-black-bounce"
        x1="0.1"
        y1="0.05"
        x2="0.95"
        y2="0.95"
      >
        <stop offset="0" stopColor="#ffe9c8" stopOpacity="0.95" />
        <stop offset="0.5" stopColor="#a9b6f0" stopOpacity="0.6" />
        <stop offset="1" stopColor="#d6deff" stopOpacity="1" />
      </linearGradient>
      <radialGradient id="atelier-black-sheen">
        <stop offset="0.7" stopColor="#93a4ea" stopOpacity="0.75" />
        <stop offset="1" stopColor="#93a4ea" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="atelier-shadow">
        <stop offset="0.6" stopColor="#03050f" stopOpacity="0.85" />
        <stop offset="1" stopColor="#03050f" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="atelier-lamplight">
        <stop offset="0.5" stopColor="#ffdca4" stopOpacity="0.95" />
        <stop offset="0.66" stopColor="#ffc777" stopOpacity="0.42" />
        <stop offset="1" stopColor="#ffb454" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="atelier-warning">
        <stop offset="0.58" stopColor="#ff2440" />
        <stop offset="0.74" stopColor="#ff2440" stopOpacity="0.6" />
        <stop offset="1" stopColor="#ff2440" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="atelier-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff3c4" />
        <stop offset="0.4" stopColor="#e3b04b" />
        <stop offset="1" stopColor="#7d5215" />
      </linearGradient>
    </>
  ),
  renderThread: renderSilk,
  renderErasing: (path) => (
    <path
      d={path}
      stroke="#e9d7ab"
      strokeOpacity={0.75}
      strokeWidth={0.075}
      strokeDasharray="0 0.1667"
      strokeLinecap="round"
      fill="none"
    />
  ),
  renderTip: () => (
    <g>
      <path
        d="M-0.02 0.05L0.2 0.02L0.92 0.05L0.2 0.09Z"
        fill="#03050f"
        opacity={0.5}
      />
      <path
        d="M-0.04 0Q0 -0.05 0.18 -0.036L0.9 0L0.18 0.036Q0 0.05 -0.04 0Z"
        fill="#dfe4ee"
      />
      <path d="M0.02 -0.026L0.18 -0.028L0.82 -0.002Z" fill="#ffffff" />
      <ellipse cx={0.07} rx={0.05} ry={0.012} fill="#30364a" />
    </g>
  ),
  renderWake: () => null,
  renderPearl,
  renderPassage,
  renderCross: ({ x, y }) => (
    <path
      d={`M${x - 0.085} ${y - 0.085}l0.17 0.17m0 -0.17l-0.17 0.17`}
      stroke="#dfe6ff"
      strokeWidth={0.05}
      strokeLinecap="round"
      fill="none"
    />
  ),
  renderKnot: ({ x, y }) => (
    <g transform={`translate(${x} ${y})`}>
      <circle r={0.36} fill="url(#atelier-warning)" opacity={0.7} />
      <circle r={0.17} fill="#c3142e" />
      <circle cx={-0.04} cy={-0.05} r={0.06} fill="#ff8b98" />
    </g>
  ),
  tipReach: 0.95,
  threadSway: 0.13,
  finale: {
    durationMs: 2_800,
    createMotion(loop) {
      const to = getNecklacePoints(loop);

      function getRatio(elapsedMs: number): number {
        return easeInOut((elapsedMs - GATHER_DELAY_MS) / GATHER_MS);
      }

      const getPoints = createCrowdMotion(
        loop,
        (elapsedMs) => mixPoints(loop.points, to, getRatio(elapsedMs)),
        CLASP_MS + 300,
      );
      return function gather(elapsedMs) {
        const ratio = getRatio(elapsedMs);
        return {
          points: ratio === 0 ? loop.points : getPoints(elapsedMs),
          cornerReach: 0.3 + 0.2 * ratio,
        };
      };
    },
    renderOver: renderFinale,
  },
};
