import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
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

type Stroke = {
  color: string;
  width: number;
  shift?: number;
  opacity?: number;
  dashes?: string;
};

/** 左上から日が差す溝。盛り上がった縁、影になる左上の壁、日の当たる右下の壁の順に重ねる。 */
const grooveStrokes: readonly Stroke[] = [
  { color: "#7a5228", width: 0.33, shift: 0.035, opacity: 0.4 },
  { color: "#f3d8a6", width: 0.31, shift: -0.006 },
  {
    color: "#fff1cf",
    width: 0.33,
    shift: -0.02,
    opacity: 0.85,
    dashes: "0.05 0.09 0.02 0.13",
  },
  { color: "#5e3c1b", width: 0.2 },
  { color: "#a57643", width: 0.125, shift: 0.03 },
  { color: "#c4935b", width: 0.05, shift: 0.056 },
  {
    color: "#6e4824",
    width: 0.12,
    shift: 0.01,
    opacity: 0.6,
    dashes: "0.02 0.11 0.03 0.17",
  },
];

const violatedGrooveStrokes: readonly Stroke[] = grooveStrokes.map(
  (stroke) =>
    ({
      ...stroke,
      color:
        {
          "#5e3c1b": "#8a0f22",
          "#a57643": "#dc2a40",
          "#c4935b": "#ff7a86",
          "#6e4824": "#8a0f22",
        }[stroke.color] ?? stroke.color,
    }) satisfies Stroke,
);

function renderGroove(path: string, violated: boolean) {
  return (violated ? violatedGrooveStrokes : grooveStrokes).map(
    ({ color, width, shift = 0, opacity = 1, dashes }) => (
      <path
        key={`${color} ${width}`}
        d={path}
        data-line
        transform={`translate(${shift} ${shift})`}
        stroke={color}
        strokeOpacity={opacity}
        strokeWidth={width}
        strokeDasharray={dashes}
        strokeLinecap={dashes ? "butt" : "round"}
        strokeLinejoin="round"
        fill="none"
      />
    ),
  );
}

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
        <g opacity={washed} className="trial-state">
          <circle r={0.485} fill="#fff4da" opacity={0.75} />
          <circle r={0.465} fill="url(#beach-pool)" />
          <path
            d="M-0.33 -0.31A0.452 0.452 0 0 1 0.2 -0.405"
            stroke="#2d6f8c"
            strokeOpacity={0.5}
            strokeWidth={0.03}
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M0.12 0.435A0.45 0.45 0 0 0 0.42 0.17"
            stroke="#ffffff"
            strokeWidth={0.035}
            strokeLinecap="round"
            fill="none"
          />
        </g>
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
        d="M-0.27 0.25A0.37 0.37 0 0 0 0.27 0.25Q0.15 0.315 0 0.31Q-0.15 0.315 -0.27 0.25Z"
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
        <stop offset="0" stopColor="#3f9cc0" />
        <stop offset="0.5" stopColor="#6fcbe2" />
        <stop offset="1" stopColor="#d6f7fb" />
      </linearGradient>
      <linearGradient id="beach-water" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#2f97c4" />
        <stop offset="1" stopColor="#86dcee" />
      </linearGradient>
      <radialGradient id="beach-warning">
        <stop offset="0.6" stopColor="#d4122c" />
        <stop offset="0.76" stopColor="#d4122c" stopOpacity="0.65" />
        <stop offset="1" stopColor="#d4122c" stopOpacity="0" />
      </radialGradient>
      <pattern
        id="beach-foam"
        width="150"
        height="46"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 20Q18 6 38 14T76 16T112 11T150 20V46H0Z"
          fill="#ffffff"
          fillOpacity="0.35"
        />
        <path
          d="M0 20Q18 6 38 14T76 16T112 11T150 20"
          fill="none"
          stroke="#ffffff"
          strokeWidth="7"
        />
        <path
          d="M0 34Q22 24 44 31T92 30T150 34"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.7"
          strokeWidth="3"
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
        <div className="beach-damp absolute inset-0 bg-[linear-gradient(transparent,rgb(110_74_38/0.26)_12%,rgb(110_74_38/0.2)_84%,transparent)]" />
        <div className="beach-wave absolute inset-x-0 top-0 h-[115%]">
          <svg className="absolute inset-x-0 top-0 h-12 w-full">
            <rect width="100%" height="46" fill="url(#beach-foam)" />
          </svg>
          <div className="absolute inset-x-0 top-[45px] bottom-0 bg-[linear-gradient(rgb(255_255_255/0.55),rgb(150_224_226/0.62)_9%,rgb(84_186_204/0.72)_50%,rgb(79_169_184/0.85))]" />
          <svg className="absolute inset-x-0 top-16 h-12 w-full scale-x-[-1] opacity-45">
            <rect width="100%" height="46" fill="url(#beach-foam)" />
          </svg>
          <svg className="absolute inset-x-0 top-[34%] h-12 w-full opacity-30">
            <rect width="100%" height="46" fill="url(#beach-foam)" />
          </svg>
        </div>
      </div>
    ),
  },
};
