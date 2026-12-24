import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
import { createRandom } from "@/games/pearl-loop/ui/trial/paint";
import { getBendPath } from "@/games/pearl-loop/ui/trial/passage-shape";
import type {
  TrialLoop,
  TrialPearl,
  TrialWorld,
} from "@/games/pearl-loop/ui/trial/trial-world";
import {
  lacquerEdgeColors,
  paintLacquerGrid,
  paintLacquerGround,
  paintLacquerTray,
} from "@/games/pearl-loop/ui/trial/worlds/lacquer-paint";

const PEARL_RADIUS = 0.36;
const POWDER_DELAY_MS = 380;
const POWDER_ROUND_MS = 1_100;

const random = createRandom(41);

/** 丸い筆跡の点を1本の道筋にまとめ、粒の数だけ図形を増やさない。 */
function getDotsPath(
  count: number,
  placeDot: (index: number) => BoardPoint,
): string {
  return Array.from({ length: count }, function toDot(_, index) {
    const { x, y } = placeDot(index);
    return `M${x.toFixed(3)} ${y.toFixed(3)}h0`;
  }).join("");
}

/** 珠のまわりに蒔いた金粉。珠に近いほど濃い。 */
function getDustPath(count: number, spread: number): string {
  return getDotsPath(count, () => {
    const angle = random() * Math.PI * 2;
    const reach = 0.375 + random() ** 2 * spread;
    return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach };
  });
}

const fineDust = getDustPath(150, 0.24);
const coarseDust = getDustPath(60, 0.17);

const fallingPowder = getDotsPath(16, () => ({
  x: (random() - 0.5) * 0.9,
  y: (random() - 0.5) * 0.9,
}));

const sheetDots = Array.from({ length: 190 }, () => ({
  x: random(),
  y: random(),
  radius: 0.006 + random() * 0.01,
}));

function renderGoldLine(path: string, violated: boolean) {
  return (
    <>
      <path
        d={path}
        data-line
        stroke="url(#lacquer-powder)"
        strokeWidth={0.3}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d={path}
        data-line
        transform="translate(0.012 0.02)"
        stroke={violated ? "#4d0808" : "#4a2f08"}
        strokeWidth={0.14}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d={path}
        data-line
        stroke={violated ? "#e02a24" : "url(#lacquer-gold)"}
        strokeWidth={0.13}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d={path}
        data-line
        transform="translate(-0.026 -0.032)"
        stroke={violated ? "#ffa08e" : "#fff6cf"}
        strokeOpacity={0.62}
        strokeWidth={0.024}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </>
  );
}

function renderPearl({ cell, pearl, center: { x, y }, state }: TrialPearl) {
  const gilded = state === "satisfied" ? 1 : 0;
  const black = pearl === "black";
  // 貝の光り方が1つずつ違って見えるよう、虹の向きをマスごとに回す。
  const turn = (cell * 67) % 360;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g
        opacity={gilded}
        className="trial-state"
        strokeLinecap="round"
        fill="none"
      >
        <circle r={0.58} fill="url(#lacquer-glow)" />
        <path d={fineDust} stroke="#e8b347" strokeWidth={0.024} />
        <path d={coarseDust} stroke="#fff0b4" strokeWidth={0.036} />
      </g>
      <circle
        r={0.6}
        fill="url(#lacquer-warning)"
        opacity={state === "broken" ? 1 : 0}
        className="trial-state"
      />
      <circle cx={0.02} cy={0.035} r={PEARL_RADIUS + 0.02} fill="#000000" />
      <circle
        r={PEARL_RADIUS}
        fill={black ? "url(#lacquer-black)" : "url(#lacquer-white)"}
      />
      <g transform={`rotate(${turn})`} opacity={gilded ? 1 : 0.62}>
        <circle
          r={PEARL_RADIUS}
          fill={black ? "url(#lacquer-black-pink)" : "url(#lacquer-pink)"}
        />
        <circle
          r={PEARL_RADIUS}
          transform="rotate(130)"
          fill={black ? "url(#lacquer-black-green)" : "url(#lacquer-green)"}
        />
        <circle
          r={PEARL_RADIUS}
          transform="rotate(235)"
          fill={black ? "url(#lacquer-black-blue)" : "url(#lacquer-blue)"}
        />
      </g>
      <circle
        r={PEARL_RADIUS}
        fill="#e0201c"
        opacity={state === "broken" ? 0.55 : 0}
        className="trial-state"
      />
      <circle
        r={PEARL_RADIUS - 0.012}
        fill="none"
        stroke={black ? "url(#lacquer-black-rim)" : "url(#lacquer-white-rim)"}
        strokeWidth={0.03}
      />
      {/* 磨いた珠に映る、障子の明かり。 */}
      <path
        d="M-0.21 -0.13L-0.13 -0.215L-0.075 -0.165L-0.155 -0.075ZM-0.105 -0.235L-0.03 -0.27L0.005 -0.225L-0.055 -0.18Z"
        fill="#ffffff"
        opacity={gilded ? 0.95 : 0.6}
      />
    </g>
  );
}

/** 金の線は、白い珠の上をまっすぐ渡り、黒い珠ではふちに沿って折れる。 */
function renderPassage({ pearl, center, directions, violated }: TrialPearl) {
  const { x, y } = center;
  if (pearl === "white") {
    return directions.map((direction) => {
      const path = `M${x + direction.x * 0.38} ${y + direction.y * 0.38}L${x} ${y}`;
      return (
        <g key={`${direction.x} ${direction.y}`}>
          <path
            d={path}
            stroke={violated ? "#5a0a0a" : "#6d4510"}
            strokeWidth={0.07}
            fill="none"
          />
          <path
            d={path}
            stroke={violated ? "#f0443a" : "#efc25c"}
            strokeWidth={0.045}
            fill="none"
          />
        </g>
      );
    });
  }
  const bend = getBendPath(center, directions, PEARL_RADIUS + 0.02);
  return (
    bend && (
      <>
        <path
          d={bend}
          stroke={violated ? "#e02a24" : "url(#lacquer-gold)"}
          strokeWidth={0.12}
          strokeLinecap="round"
          fill="none"
        />
        <path
          d={bend}
          stroke={violated ? "#ffa08e" : "#fff6cf"}
          strokeWidth={0.03}
          strokeLinecap="round"
          fill="none"
        />
      </>
    )
  );
}

/** 銀で引いた×。入りを太く、抜きを細くする。 */
function renderCross({ x, y }: BoardPoint) {
  return (
    <g transform={`translate(${x} ${y})`} fill="#e6edf3">
      <path d="M-0.125 -0.075Q-0.12 -0.125 -0.07 -0.118L0.125 0.105L0.105 0.125Z" />
      <path d="M0.075 -0.125Q0.125 -0.12 0.118 -0.07L-0.105 0.125L-0.125 0.105Z" />
    </g>
  );
}

function renderPowder({ board, cells, points }: TrialLoop) {
  return (
    <>
      <clipPath id="lacquer-lid">
        <rect
          x={-0.05}
          y={-0.05}
          width={board.columns + 0.1}
          height={board.rows + 0.1}
          rx={0.12}
        />
      </clipPath>
      <g clipPath="url(#lacquer-lid)">
        <rect
          x={-board.columns * 1.3}
          y={-1}
          width={board.columns * 0.9}
          height={board.rows + 2}
          fill="url(#lacquer-sweep)"
          className="lacquer-sweep"
        />
      </g>
      {points.map(({ x, y }, order) => (
        <g key={cells[order]} transform={`translate(${x} ${y})`}>
          <path
            d={fallingPowder}
            transform={`rotate(${order * 80})`}
            stroke={order % 2 === 0 ? "#ffe9a6" : "#e8b347"}
            strokeWidth={0.05}
            strokeLinecap="round"
            fill="none"
            className="lacquer-powder"
            style={{
              animationDelay: `${POWDER_DELAY_MS + (order / points.length) * POWDER_ROUND_MS}ms`,
            }}
          />
        </g>
      ))}
    </>
  );
}

export const lacquer: TrialWorld = {
  tone: "dark",
  groundTop: lacquerEdgeColors.top,
  groundBottom: lacquerEdgeColors.bottom,
  paintGround: paintLacquerGround,
  trayBleedPx: 34,
  paintTray: paintLacquerTray,
  paintGrid: paintLacquerGrid,
  veilColor: "#120c0b",
  renderDefs: () => (
    <>
      <linearGradient
        id="lacquer-gold"
        gradientUnits="userSpaceOnUse"
        x1={0}
        y1={0}
        x2={0.85}
        y2={1.05}
        spreadMethod="reflect"
      >
        <stop offset="0" stopColor="#ffe59a" />
        <stop offset="0.4" stopColor="#e2aa3c" />
        <stop offset="1" stopColor="#b17a1e" />
      </linearGradient>
      <pattern
        id="lacquer-powder"
        width={1}
        height={1}
        patternUnits="userSpaceOnUse"
      >
        {sheetDots.map(({ x, y, radius }) => (
          <circle
            key={`${x} ${y}`}
            cx={x}
            cy={y}
            r={radius}
            fill="#d9a340"
            fillOpacity={0.85}
          />
        ))}
      </pattern>
      <radialGradient
        id="lacquer-white"
        cx="0.5"
        cy="0.5"
        r="0.54"
        fx="0.36"
        fy="0.3"
      >
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.5" stopColor="#f3efe9" />
        <stop offset="0.85" stopColor="#c6c2c8" />
        <stop offset="1" stopColor="#8d8796" />
      </radialGradient>
      <radialGradient id="lacquer-pink" cx="0.75" cy="0.5" r="0.42">
        <stop offset="0" stopColor="#ff9fc4" stopOpacity="0.75" />
        <stop offset="1" stopColor="#ff9fc4" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="lacquer-green" cx="0.75" cy="0.5" r="0.42">
        <stop offset="0" stopColor="#8df0c4" stopOpacity="0.7" />
        <stop offset="1" stopColor="#8df0c4" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="lacquer-blue" cx="0.75" cy="0.5" r="0.42">
        <stop offset="0" stopColor="#8fc0ff" stopOpacity="0.75" />
        <stop offset="1" stopColor="#8fc0ff" stopOpacity="0" />
      </radialGradient>
      <radialGradient
        id="lacquer-black"
        cx="0.5"
        cy="0.5"
        r="0.54"
        fx="0.36"
        fy="0.3"
      >
        <stop offset="0" stopColor="#4a6a70" />
        <stop offset="0.5" stopColor="#1b2d36" />
        <stop offset="1" stopColor="#0a1118" />
      </radialGradient>
      <radialGradient id="lacquer-black-pink" cx="0.75" cy="0.5" r="0.4">
        <stop offset="0" stopColor="#b0408c" stopOpacity="0.75" />
        <stop offset="1" stopColor="#b0408c" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="lacquer-black-green" cx="0.75" cy="0.5" r="0.4">
        <stop offset="0" stopColor="#20a07c" stopOpacity="0.8" />
        <stop offset="1" stopColor="#20a07c" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="lacquer-black-blue" cx="0.75" cy="0.5" r="0.4">
        <stop offset="0" stopColor="#2f63c4" stopOpacity="0.75" />
        <stop offset="1" stopColor="#2f63c4" stopOpacity="0" />
      </radialGradient>
      <linearGradient
        id="lacquer-white-rim"
        x1="0.1"
        y1="0.1"
        x2="0.9"
        y2="0.9"
      >
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
        <stop offset="1" stopColor="#8b8494" stopOpacity="0.7" />
      </linearGradient>
      <linearGradient
        id="lacquer-black-rim"
        x1="0.1"
        y1="0.1"
        x2="0.9"
        y2="0.9"
      >
        <stop offset="0" stopColor="#d3e4e2" />
        <stop offset="0.5" stopColor="#6f8b92" />
        <stop offset="1" stopColor="#8fb0b4" />
      </linearGradient>
      <radialGradient id="lacquer-glow">
        <stop offset="0.55" stopColor="#e8a93a" stopOpacity="0.75" />
        <stop offset="0.72" stopColor="#c98a24" stopOpacity="0.3" />
        <stop offset="1" stopColor="#c98a24" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="lacquer-warning">
        <stop offset="0.58" stopColor="#f2261f" />
        <stop offset="0.74" stopColor="#f2261f" stopOpacity="0.55" />
        <stop offset="1" stopColor="#f2261f" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="lacquer-sweep">
        <stop offset="0" stopColor="#ffe9b8" stopOpacity="0" />
        <stop offset="0.3" stopColor="#ffe9b8" stopOpacity="0.1" />
        <stop offset="0.5" stopColor="#ffe9b8" stopOpacity="0.4" />
        <stop offset="0.7" stopColor="#ffe9b8" stopOpacity="0.1" />
        <stop offset="1" stopColor="#ffe9b8" stopOpacity="0" />
      </linearGradient>
    </>
  ),
  renderThread: renderGoldLine,
  renderErasing: (path) => (
    <path
      d={path}
      stroke="#dca544"
      strokeOpacity={0.7}
      strokeWidth={0.06}
      strokeDasharray="0 0.1667"
      strokeLinecap="round"
      fill="none"
    />
  ),
  // 立てて持った筆を、真上から見る。軸は丸い小口だけが見え、これから通る珠を隠さない。
  renderTip: () => (
    <>
      <ellipse
        cx={0.27}
        cy={0.05}
        rx={0.17}
        ry={0.12}
        fill="#000000"
        opacity={0.5}
      />
      <path
        d="M-0.04 0Q0.08 -0.09 0.24 -0.1V0.1Q0.08 0.09 -0.04 0Z"
        fill="#4a2f18"
      />
      <path
        d="M-0.04 0Q0.04 -0.065 0.12 -0.078Q0.08 0 0.12 0.078Q0.04 0.065 -0.04 0Z"
        fill="#f6cf6c"
      />
      <circle cx={0.25} r={0.125} fill="#1c120b" />
      <circle cx={0.25} r={0.1} fill="#c79a55" />
      <circle cx={0.25} r={0.045} fill="#7d5726" />
      <path
        d="M0.175 -0.03A0.082 0.082 0 0 1 0.235 -0.082"
        stroke="#fbe6b6"
        strokeWidth={0.024}
        strokeLinecap="round"
        fill="none"
      />
    </>
  ),
  tipReach: 0.4,
  renderWake: () => (
    <path
      stroke="#fff8da"
      strokeWidth={0.09}
      strokeLinecap="round"
      fill="none"
    />
  ),
  renderPearl,
  renderPassage,
  renderCross,
  renderKnot: ({ x, y }) => (
    <g transform={`translate(${x} ${y})`}>
      <circle r={0.4} fill="url(#lacquer-warning)" opacity={0.75} />
      <circle r={0.17} fill="#d3211c" />
      <circle cx={-0.04} cy={-0.05} r={0.05} fill="#ffb0a0" />
    </g>
  ),
  threadSway: 0,
  finale: {
    durationMs: 2_800,
    renderUnder: ({ path }) => (
      <g className="lacquer-shine">
        {[0.78, 0.66, 0.54, 0.44, 0.34, 0.25].map((width) => (
          <path
            key={width}
            d={path}
            stroke="#f0ab3c"
            strokeOpacity={0.085}
            strokeWidth={width}
            strokeLinejoin="round"
            fill="none"
          />
        ))}
      </g>
    ),
    renderOver: renderPowder,
  },
};
