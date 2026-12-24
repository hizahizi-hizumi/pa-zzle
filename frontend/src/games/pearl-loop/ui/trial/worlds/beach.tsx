import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
import { createRandom } from "@/games/pearl-loop/ui/trial/paint";
import type {
  TrialPearl,
  TrialWorld,
} from "@/games/pearl-loop/ui/trial/trial-world";
import {
  beachEdgeColors,
  paintBeachGrid,
  paintBeachGround,
  paintBeachTray,
} from "@/games/pearl-loop/ui/trial/worlds/beach-paint";

const PEARL_RADIUS = 0.36;
const POOL_SHORE =
  "M-0.1 -0.43C0.06 -0.5 0.2 -0.42 0.33 -0.35C0.47 -0.26 0.43 -0.1 0.47 0.04C0.5 0.22 0.38 0.32 0.27 0.42C0.13 0.52 -0.02 0.44 -0.16 0.46C-0.34 0.46 -0.41 0.31 -0.46 0.17C-0.52 0.01 -0.43 -0.12 -0.42 -0.24C-0.36 -0.4 -0.23 -0.39 -0.1 -0.43Z";

type Stroke = {
  color: string;
  width: number;
  shift?: number;
  opacity?: number;
};

/** 左上から日が差す溝。盛り上がった縁、影になる左上の壁、日の当たる右下の壁の順に重ね、最後に砂の粒を散らす。 */
const grooveStrokes: readonly Stroke[] = [
  { color: "#7a5228", width: 0.36, shift: 0.04, opacity: 0.34 },
  { color: "#e9c994", width: 0.33, shift: 0.004 },
  { color: "#fbe6bd", width: 0.27, shift: -0.022 },
  { color: "#6a4520", width: 0.205 },
  { color: "#94683a", width: 0.15, shift: 0.026 },
  { color: "#b98a55", width: 0.075, shift: 0.05 },
];

const violatedColors: Record<string, string> = {
  "#6a4520": "#8a0f22",
  "#94683a": "#cf2239",
  "#b98a55": "#f05a6a",
};

function renderGroove(path: string, violated: boolean) {
  return (
    <>
      {grooveStrokes.map(({ color, width, shift = 0, opacity = 1 }) => (
        <path
          key={color}
          d={path}
          data-line
          transform={`translate(${shift} ${shift})`}
          stroke={violated ? (violatedColors[color] ?? color) : color}
          strokeOpacity={opacity}
          strokeWidth={width}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ))}
      <path
        d={path}
        data-line
        stroke="url(#beach-grain)"
        strokeWidth={0.38}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </>
  );
}

const random = createRandom(12);

/** 溝の縁からこぼれた砂の粒。1マスごとに同じ散り方を繰り返す。 */
const sandGrains = Array.from({ length: 150 }, () => ({
  x: random(),
  y: random(),
  radius: 0.007 + random() * 0.012,
  color: random() < 0.5 ? "#fff0cc" : "#7d5529",
}));

/** 波の先の泡。先に近いほど大きく、多い。 */
const foamBubbles = Array.from({ length: 120 }, () => {
  const away = random() ** 2;
  return {
    x: random() * 300,
    y: 20 + away * 25,
    radius: 2.6 - away * 1.9,
  };
});

/** 白い真珠は溝に沿って細長くくぼみ、黒い真珠は溝の角に丸くはまる。 */
function getHollowTransform({ pearl, directions }: TrialPearl): string {
  const [first] = directions;
  if (pearl === "black" || first === undefined) {
    return "";
  }
  return first.x === 0 ? "scale(0.94 1.14)" : "scale(1.14 0.94)";
}

function renderPearl(view: TrialPearl) {
  const {
    pearl,
    center: { x, y },
    state,
    directions,
  } = view;
  const washed = state === "satisfied" ? 1 : 0;
  const black = pearl === "black";
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle
        r={0.6}
        fill="url(#beach-warning)"
        opacity={state === "broken" ? 1 : 0}
        className="trial-state"
      />
      <g transform={getHollowTransform(view)}>
        <circle
          r={0.44}
          fill="url(#beach-hollow)"
          opacity={directions.length > 0 ? 1 : 0.6}
        />
      </g>
      {/* 真珠の裾に寄った潮だまり。まん丸にすると目玉に見えるので、岸を不ぞろいにする。 */}
      <g opacity={washed} className="trial-state">
        <path d={POOL_SHORE} transform="scale(1.13)" fill="url(#beach-wet)" />
        <path d={POOL_SHORE} fill="url(#beach-pool)" />
        <path
          d="M0.2 0.4Q0.36 0.34 0.42 0.17"
          stroke="#ffffff"
          strokeOpacity={0.95}
          strokeWidth={0.032}
          strokeLinecap="round"
          fill="none"
        />
        <circle cx={-0.4} cy={0.17} r={0.022} fill="#ffffff" />
        <circle cx={-0.35} cy={0.25} r={0.014} fill="#ffffff" />
      </g>
      <ellipse
        cx={0.13}
        cy={0.12}
        rx={0.4}
        ry={0.34}
        transform="rotate(42 0.13 0.12)"
        fill="url(#beach-shadow)"
      />
      <circle
        r={PEARL_RADIUS}
        fill={black ? "url(#beach-black)" : "url(#beach-white)"}
      />
      <circle
        r={PEARL_RADIUS}
        fill={black ? "url(#beach-black-orient)" : "url(#beach-orient)"}
        opacity={0.35 + washed * 0.65}
        className="trial-state"
      />
      <circle
        r={PEARL_RADIUS}
        fill="#e3122d"
        opacity={state === "broken" ? 0.5 : 0}
        className="trial-state"
      />
      {/* 手前の砂が、真珠の裾にかぶる。 */}
      <path
        d="M-0.31 0.21Q-0.2 0.4 0 0.41Q0.2 0.4 0.31 0.21Q0.24 0.3 0.14 0.31Q0.06 0.35 -0.03 0.325Q-0.13 0.34 -0.19 0.285Q-0.27 0.28 -0.31 0.21Z"
        fill="#d9b27c"
        opacity={1 - washed}
        className="trial-state"
      />
      <ellipse
        cx={-0.13}
        cy={-0.15}
        rx={0.1}
        ry={0.065}
        transform="rotate(-42 -0.13 -0.15)"
        fill="url(#beach-specular)"
        opacity={washed ? 1 : 0.7}
      />
      <circle
        cx={-0.14}
        cy={-0.16}
        r={0.045}
        fill="#ffffff"
        opacity={washed}
        className="trial-state"
      />
    </g>
  );
}

function renderCross({ x, y }: BoardPoint) {
  const path = `M${x - 0.095} ${y - 0.095}l0.19 0.19m0 -0.19l-0.19 0.19`;
  return (
    <>
      <path
        d={path}
        transform="translate(0.022 0.022)"
        stroke="#fff3d6"
        strokeWidth={0.075}
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={path}
        stroke="#583716"
        strokeWidth={0.06}
        strokeLinecap="round"
        fill="none"
      />
    </>
  );
}

export const beach: TrialWorld = {
  tone: "light",
  groundTop: beachEdgeColors.top,
  groundBottom: beachEdgeColors.bottom,
  paintGround: paintBeachGround,
  trayBleedPx: 14,
  paintTray: paintBeachTray,
  paintGrid: paintBeachGrid,
  veilColor: "#d3ac76",
  renderDefs: () => (
    <>
      <radialGradient
        id="beach-white"
        cx="0.5"
        cy="0.5"
        r="0.54"
        fx="0.34"
        fy="0.3"
      >
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.45" stopColor="#fffaf3" />
        <stop offset="0.78" stopColor="#e3d5d0" />
        <stop offset="1" stopColor="#a08a86" />
      </radialGradient>
      <radialGradient id="beach-orient" cx="0.64" cy="0.68" r="0.42">
        <stop offset="0" stopColor="#ffd9d2" stopOpacity="0.9" />
        <stop offset="0.5" stopColor="#cdeaf4" stopOpacity="0.7" />
        <stop offset="1" stopColor="#cdeaf4" stopOpacity="0" />
      </radialGradient>
      <radialGradient
        id="beach-black"
        cx="0.5"
        cy="0.5"
        r="0.54"
        fx="0.34"
        fy="0.3"
      >
        <stop offset="0" stopColor="#93a0a8" />
        <stop offset="0.28" stopColor="#3d4750" />
        <stop offset="0.72" stopColor="#14191f" />
        <stop offset="1" stopColor="#2e2a2c" />
      </radialGradient>
      <radialGradient id="beach-black-orient" cx="0.62" cy="0.68" r="0.42">
        <stop offset="0" stopColor="#4aa79c" stopOpacity="0.65" />
        <stop offset="0.6" stopColor="#6b4a92" stopOpacity="0.4" />
        <stop offset="1" stopColor="#6b4a92" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="beach-specular">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="beach-shadow">
        <stop offset="0.5" stopColor="#4a2d10" stopOpacity="0.62" />
        <stop offset="1" stopColor="#4a2d10" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="beach-hollow">
        <stop offset="0.72" stopColor="#6b4520" stopOpacity="0.85" />
        <stop offset="1" stopColor="#6b4520" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="beach-pool" x1="0.15" y1="0.1" x2="0.85" y2="0.9">
        <stop offset="0" stopColor="#4c8f9c" />
        <stop offset="0.5" stopColor="#7cc6cd" />
        <stop offset="1" stopColor="#d8f3ee" />
      </linearGradient>
      <radialGradient id="beach-wet">
        <stop offset="0.7" stopColor="#6f4a24" stopOpacity="0.7" />
        <stop offset="1" stopColor="#6f4a24" stopOpacity="0" />
      </radialGradient>
      <pattern
        id="beach-grain"
        width={1}
        height={1}
        patternUnits="userSpaceOnUse"
      >
        {sandGrains.map(({ x, y, radius, color }) => (
          <circle key={`${x} ${y}`} cx={x} cy={y} r={radius} fill={color} />
        ))}
      </pattern>
      <radialGradient id="beach-warning">
        <stop offset="0.6" stopColor="#d4122c" />
        <stop offset="0.76" stopColor="#d4122c" stopOpacity="0.65" />
        <stop offset="1" stopColor="#d4122c" stopOpacity="0" />
      </radialGradient>
      <pattern
        id="beach-foam"
        width="300"
        height="46"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 20Q18 5 44 13T96 19T152 9T214 17T262 12T300 20V47H0Z"
          fill="rgb(190 234 230 / 0.62)"
        />
        <path
          d="M0 20Q18 5 44 13T96 19T152 9T214 17T262 12T300 20"
          fill="none"
          stroke="#ffffff"
          strokeWidth="6"
        />
        {foamBubbles.map(({ x, y, radius }) => (
          <circle key={`${x} ${y}`} cx={x} cy={y} r={radius} fill="#ffffff" />
        ))}
      </pattern>
      <pattern
        id="beach-foam-trail"
        width="300"
        height="46"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 24Q30 8 62 20T130 18T204 26T300 24M40 36Q90 26 150 34T260 32"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </pattern>
    </>
  ),
  renderThread: renderGroove,
  renderErasing: (path) => (
    <path
      d={path}
      stroke="#7a5228"
      strokeOpacity={0.75}
      strokeWidth={0.08}
      strokeDasharray="0 0.1667"
      strokeLinecap="round"
      fill="none"
    />
  ),
  renderTip: () => (
    <>
      <path
        d="M0.02 -0.2Q0.3 -0.2 0.32 0.02Q0.3 0.24 0.02 0.22Q0.17 0.02 0.02 -0.2Z"
        fill="#7a5228"
        opacity={0.45}
        transform="translate(0.04 0.04)"
      />
      <path
        d="M0.02 -0.2Q0.27 -0.18 0.28 0Q0.27 0.2 0.02 0.2Q0.15 0 0.02 -0.2Z"
        fill="#f6dcab"
      />
      <g fill="#f6dcab" stroke="#7a5228" strokeWidth={0.012}>
        <circle cx={0.36} cy={-0.13} r={0.034} />
        <circle cx={0.42} cy={0.05} r={0.026} />
        <circle cx={0.31} cy={0.2} r={0.03} />
        <circle cx={0.17} cy={-0.29} r={0.026} />
        <circle cx={0.12} cy={0.31} r={0.024} />
      </g>
    </>
  ),
  renderWake: () => (
    <path
      stroke="#4a2d10"
      strokeOpacity={0.55}
      strokeWidth={0.19}
      strokeLinecap="round"
      fill="none"
    />
  ),
  renderPearl,
  renderPassage: () => null,
  renderCross,
  renderKnot: ({ x, y }) => (
    <g transform={`translate(${x} ${y})`}>
      <circle r={0.38} fill="url(#beach-warning)" opacity={0.7} />
      <circle r={0.18} fill="#b80f27" />
      <circle cx={0.02} cy={0.03} r={0.12} fill="#e2354b" />
    </g>
  ),
  threadSway: 0,
  finale: {
    durationMs: 2_900,
    renderUnder: ({ board: { columns, rows } }) => (
      <rect
        x={-0.1}
        y={-0.1}
        width={columns + 0.2}
        height={rows + 0.2}
        rx={0.2}
        fill="#6f4a24"
        fillOpacity={0.3}
        className="beach-damp"
      />
    ),
    renderOnThread: ({ path }) => (
      <g className="beach-filling">
        <path
          d={path}
          stroke="#fff4da"
          strokeOpacity={0.8}
          strokeWidth={0.29}
          fill="none"
        />
        <path d={path} stroke="#247fa8" strokeWidth={0.235} fill="none" />
        <path
          d={path}
          transform="translate(0.018 0.02)"
          stroke="#62c8e4"
          strokeWidth={0.18}
          fill="none"
        />
        <path
          d={path}
          transform="translate(0.03 0.035)"
          stroke="#d9f8fd"
          strokeWidth={0.07}
          fill="none"
        />
        <path
          d={path}
          pathLength={100}
          stroke="#ffffff"
          strokeWidth={0.15}
          strokeDasharray="7 93"
          strokeLinecap="round"
          fill="none"
          className="beach-gleam"
        />
      </g>
    ),
    renderScreen: () => (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-clip"
      >
        <div className="beach-wave absolute inset-x-0 top-0 h-[115%]">
          <svg className="absolute inset-x-0 top-0 h-12 w-full">
            <rect width="100%" height="46" fill="url(#beach-foam)" />
          </svg>
          <div className="absolute inset-x-0 top-[45px] bottom-0 bg-[linear-gradient(rgb(190_234_230/0.62),rgb(126_212_214/0.7)_16%,rgb(84_186_204/0.76)_55%,rgb(79_169_184/0.88))]" />
          <svg className="absolute inset-x-0 top-20 h-12 w-full opacity-70">
            <rect width="100%" height="46" fill="url(#beach-foam-trail)" />
          </svg>
          <svg className="absolute inset-x-0 top-[36%] h-12 w-full scale-x-[-1] opacity-40">
            <rect width="100%" height="46" fill="url(#beach-foam-trail)" />
          </svg>
        </div>
      </div>
    ),
  },
};
