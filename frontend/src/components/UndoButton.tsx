import { Undo2 } from "lucide-react";

import { useTouchTap } from "@/components/touch-tap";
import { PLAY_OPERATION_LABELS } from "@/games/play-vocabulary";

type UndoButtonProps = {
  disabled: boolean;
  onUndo: () => void;
};

export function UndoButton({ disabled, onUndo }: UndoButtonProps) {
  const { getTapHandlers } = useTouchTap();

  return (
    <button
      type="button"
      className="inline-flex size-12 items-center justify-center rounded-full outline-(length:--border-width-play-line) outline-solid outline-(--play-touch-outline,transparent) bg-(--play-touch,var(--background)) text-(--play-given,var(--foreground)) transition-colors hover:bg-[color-mix(in_oklab,var(--play-touch,var(--background))_85%,var(--play-ground-color,var(--accent)))] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:bg-transparent disabled:opacity-50"
      aria-label={PLAY_OPERATION_LABELS.undo}
      {...getTapHandlers(onUndo)}
      disabled={disabled}
    >
      <Undo2 className="size-6" strokeWidth={1.5} />
    </button>
  );
}
