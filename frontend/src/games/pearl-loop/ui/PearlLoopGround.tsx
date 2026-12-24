import { nightSkyColors } from "@/games/pearl-loop/ui/night-sky-colors";
import { cn } from "@/lib/utils";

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

type PearlLoopGroundProps = {
  /** 盤の下に文を置く画面で渡し、星が句読点や印に見えないようにする。 */
  hasTextBelowBoard?: boolean;
};

export function PearlLoopGround({
  hasTextBelowBoard = false,
}: PearlLoopGroundProps) {
  return (
    <div
      className="relative size-full"
      style={{ backgroundColor: nightSkyColors.sky }}
    >
      {stars
        .filter(({ wideOnly }) => wideOnly || !hasTextBelowBoard)
        .map(({ left, bottom, wideOnly }) => (
          <span
            key={left}
            className={cn(
              "absolute size-1 rounded-full",
              wideOnly && "hidden lg:block",
            )}
            style={{ left, bottom, backgroundColor: nightSkyColors.star }}
          />
        ))}
    </div>
  );
}
