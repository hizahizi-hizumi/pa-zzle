import { Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { useTouchTap } from "@/components/touch-tap";
import { cityColors } from "@/games/skyscrapers/ui/city-colors";
import { cn } from "@/lib/utils";

type SkyscrapersMemoToggleProps = {
  active: boolean;
  disabled: boolean;
  overlay?: ReactNode;
  onToggle: () => void;
};

export function SkyscrapersMemoToggle({
  active,
  disabled,
  overlay,
  onToggle,
}: SkyscrapersMemoToggleProps) {
  const { getTapHandlers } = useTouchTap();

  return (
    <button
      type="button"
      aria-label="メモ"
      aria-pressed={active}
      disabled={disabled}
      className={cn(
        "relative inline-flex size-12 touch-manipulation select-none items-center justify-center rounded-full border-(length:--border-width-normal) outline-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
        !active &&
          "border-(--play-line-color,var(--border)) bg-background hover:bg-accent hover:text-accent-foreground",
      )}
      style={
        active
          ? {
              backgroundColor: cityColors.memo,
              borderColor: cityColors.memo,
              color: cityColors.sign,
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
