import type { TrialWorld } from "@/games/pearl-loop/ui/trial/trial-world";

const TRAY = "#e3c795";
const WATER = "#3897ad";
const WAVE_ID = "pearl-loop-trial-wave";

export const beach: TrialWorld = {
  tone: "light",
  colors: {
    ground: "#f3e6cb",
    tray: TRAY,
    grid: "#d3b37c",
    whitePearl: "#ffffff",
    blackPearl: "#2a2f3a",
    shine: TRAY,
    thread: "#96652f",
    violation: "#dc3a35",
  },
  groundBottom: WATER,
  renderOrnament: () => (
    <svg className="absolute inset-x-0 bottom-0 h-20 w-full">
      <defs>
        <pattern
          id={WAVE_ID}
          width={120}
          height={80}
          patternUnits="userSpaceOnUse"
        >
          <path d="M0 5Q30 -5 60 5T120 5V80H0Z" fill={WATER} />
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
