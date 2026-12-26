import { Pencil } from "lucide-react";
import type { ReactNode } from "react";

import { useTouchTap } from "@/components/touch-tap";
import { magicSquareTone } from "@/games/magic-square/ui/magic-square-tone";
import { cn } from "@/lib/utils";

type MagicSquareMemoToggleProps = {
  active: boolean;
  disabled: boolean;
  onToggle: () => void;
  overlay?: ReactNode;
};

export function MagicSquareMemoToggle({
  active,
  disabled,
  onToggle,
  overlay = null,
}: MagicSquareMemoToggleProps) {
  const { getTapHandlers } = useTouchTap();

  return (
    <button
      type="button"
      aria-label="メモ"
      aria-pressed={active}
      disabled={disabled}
      className={cn(
        "relative inline-flex size-12 items-center justify-center rounded-full border-(length:--border-width-normal) outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
        !active &&
          "border-(--play-line-color,var(--border)) bg-background hover:bg-accent hover:text-accent-foreground",
      )}
      style={
        active
          ? {
              backgroundColor: magicSquareTone.memoInk,
              borderColor: magicSquareTone.memoInk,
              color: magicSquareTone.tablet,
            }
          : undefined
      }
      {...getTapHandlers(onToggle)}
    >
      <Pencil aria-hidden="true" className="size-5" />
      {overlay}
    </button>
  );
}
