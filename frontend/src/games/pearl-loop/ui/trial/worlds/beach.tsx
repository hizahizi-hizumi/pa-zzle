import type { TrialWorld } from "@/games/pearl-loop/ui/trial/trial-world";

const TRAY = "#e3c795";
const SEA = "#a5d3d8";
const WATER = "#186f88";
const WAVE_ID = "pearl-loop-trial-wave";

export const beach: TrialWorld = {
  tone: "light",
  colors: {
    ground: "#f3e6cb",
    tray: TRAY,
    grid: "#d3b37c",
    whitePearl: "#ffffff",
    blackPearl: "#2a2f3a",
    whiteShine: "#e6e9ec",
    blackShine: "#a5a9b0",
    thread: "#96652f",
    cross: "#a47f49",
    violation: "#d9332e",
  },
  groundBottom: SEA,
  renderOrnament: () => (
    <svg className="absolute inset-x-0 bottom-0 h-24 w-full">
      <defs>
        <pattern
          id={WAVE_ID}
          width={120}
          height={96}
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 5Q30 -5 60 5T120 5V96H0Z" fill={SEA} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${WAVE_ID})`} />
    </svg>
  ),
  finale: {
    durationMs: 1_900,
    clearsGrid: false,
    keepsRims: true,
    tideColor: WATER,
  },
};
