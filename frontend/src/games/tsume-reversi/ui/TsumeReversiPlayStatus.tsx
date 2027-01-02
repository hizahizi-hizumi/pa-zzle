import { playPartStyles } from "@/components/play-part-styles";
import type { TsumeReversiSide } from "@/games/tsume-reversi/puzzle/board";
import type { TsumeReversiSessionPhase } from "@/games/tsume-reversi/session/session";
import { cn } from "@/lib/utils";

type TsumeReversiPlayStatusProps = {
  phase: TsumeReversiSessionPhase;
  passedSide: TsumeReversiSide | null;
};

const passLabels = {
  black: "黒は休み",
  white: "白は休み",
} as const satisfies Record<TsumeReversiSide, string>;

export function TsumeReversiPlayStatus({
  phase,
  passedSide,
}: TsumeReversiPlayStatusProps) {
  return (
    <p
      role="status"
      className={cn(
        "flex h-7 shrink-0 items-center justify-center",
        phase === "stuck" ? playPartStyles.wrong : playPartStyles.given,
      )}
    >
      {phase === "stuck"
        ? "黒も白も打てません"
        : passedSide !== null && passLabels[passedSide]}
    </p>
  );
}
