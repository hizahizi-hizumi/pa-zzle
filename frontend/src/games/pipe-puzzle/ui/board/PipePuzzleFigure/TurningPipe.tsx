import { useState } from "react";

import { countPipeTurns, type PipeKind } from "@/games/pipe-puzzle/puzzle/pipe";
import { pipePaths } from "@/games/pipe-puzzle/ui/board/pipe-geometry";
import { cn } from "@/lib/utils";

type TurningPipeProps = {
  kind: PipeKind;
  turn: number;
  watered: boolean;
  /** 水の色を、回り終わったときに変えるか。続けて流す完成の線とずれないよう、線と同じくブラウザの動きの時計で待つ。 */
  colorsAfterTurn: boolean;
};

// 完成したときに中を通す白い線（solvedLightWidth）の両側に、水の色が線の2倍より太く残る太さ。
const PIPE_WIDTH = 0.26;
// 44px のマスで、管の縁から3px 張り出す大きさ。切れた管の端と、行き止まりを見分けられる。
const END_CAP_RADIUS = 0.2;

/** マスの真ん中を原点に描く。 */
export function TurningPipe({
  kind,
  turn,
  watered,
  colorsAfterTurn,
}: TurningPipeProps) {
  // ひと回りして向きの数が 0 に戻っても左へ回って見えないよう、角度は足し続ける。
  const [shown, setShown] = useState({ turn, angle: turn * 90 });
  if (shown.turn !== turn) {
    const period = countPipeTurns(kind);
    const quarterTurns = (turn - shown.turn + period) % period;
    setShown({ turn, angle: shown.angle + quarterTurns * 90 });
  }

  return (
    <g
      className={cn(
        colorsAfterTurn
          ? "[transition:rotate_var(--pipe-turn-duration)_var(--ease-enter),color_0s_linear_var(--pipe-turn-duration)]"
          : "transition-[rotate] duration-(--pipe-turn-duration) ease-enter",
        "motion-reduce:transition-none",
        watered ? "text-play-own" : "text-play-touch",
      )}
      style={{ rotate: `${shown.angle}deg` }}
    >
      <path
        d={pipePaths[kind]}
        fill="none"
        stroke="currentColor"
        strokeWidth={PIPE_WIDTH}
      />
      {kind === "end" && <circle r={END_CAP_RADIUS} fill="currentColor" />}
    </g>
  );
}
