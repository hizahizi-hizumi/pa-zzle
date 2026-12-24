import type { TrialWorld } from "@/games/pearl-loop/ui/trial/trial-world";
import { cn } from "@/lib/utils";

const SKY = "#384a85";
const STARLIGHT = "#a6baf0";

/** 盤と見出しに重ならない所。左右の星は、盤の横に地が空く広い画面にだけ置く。 */
const stars = [
  { left: "9%", bottom: "16%", wideOnly: false },
  { left: "27%", bottom: "13%", wideOnly: false },
  { left: "73%", bottom: "16%", wideOnly: false },
  { left: "87%", bottom: "14%", wideOnly: false },
  { left: "6%", bottom: "4%", wideOnly: false },
  { left: "95%", bottom: "6%", wideOnly: false },
  { left: "8%", bottom: "74%", wideOnly: true },
  { left: "21%", bottom: "55%", wideOnly: true },
  { left: "13%", bottom: "34%", wideOnly: true },
  { left: "77%", bottom: "70%", wideOnly: true },
  { left: "91%", bottom: "52%", wideOnly: true },
  { left: "81%", bottom: "30%", wideOnly: true },
] as const;

export const nightSky: TrialWorld = {
  tone: "dark",
  colors: {
    ground: SKY,
    tray: null,
    grid: "#5062a0",
    whitePearl: "#ffffff",
    blackPearl: "#0a0e1f",
    whiteShine: "#e6e9ec",
    blackShine: "#a5a9b0",
    thread: STARLIGHT,
    cross: "#8b9cd3",
    violation: "#ff6b70",
  },
  groundBottom: SKY,
  renderOrnament: () =>
    stars.map(({ left, bottom, wideOnly }) => (
      <span
        key={left}
        className={cn(
          "absolute size-1 rounded-full",
          wideOnly && "hidden lg:block",
        )}
        style={{ left, bottom, backgroundColor: STARLIGHT }}
      />
    )),
  finale: { durationMs: 1_600, clearsGrid: true, keepsRims: true },
};
