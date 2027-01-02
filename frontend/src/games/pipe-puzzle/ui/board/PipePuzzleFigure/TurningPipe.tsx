import { useState } from "react";

import { countPipeTurns, type PipeKind } from "@/games/pipe-puzzle/puzzle/pipe";
import { pipePaths } from "@/games/pipe-puzzle/ui/board/pipe-geometry";
import { cn } from "@/lib/utils";

type TurningPipeProps = {
  kind: PipeKind;
  turn: number;
  watered: boolean;
};

const PIPE_WIDTH = 0.26;
const END_CAP_RADIUS = 0.2;

/** マスの真ん中を原点に描く。 */
export function TurningPipe({ kind, turn, watered }: TurningPipeProps) {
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
        "transition-[rotate] duration-(--pipe-turn-duration) ease-enter motion-reduce:transition-none",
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
