import { Pencil } from "lucide-react";
import { useTouchTap } from "@/components/touch-tap";
import { cityColors } from "@/games/skyscrapers/ui/city-colors";
import { cn } from "@/lib/utils";

type SkyscrapersMemoToggleProps = {
  active: boolean;
  disabled: boolean;
  onToggle: () => void;
};

export function SkyscrapersMemoToggle({
  active,
  disabled,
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
        "inline-flex size-12 touch-manipulation select-none items-center justify-center rounded-full border-(length:--border-width-normal) outline-none [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
        !active && "bg-background hover:bg-accent hover:text-accent-foreground",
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
    </button>
  );
}
