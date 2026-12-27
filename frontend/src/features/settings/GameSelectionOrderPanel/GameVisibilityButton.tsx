import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GameCatalogOption } from "@/features/settings/GameCatalogContext";

type GameVisibilityButtonProps = {
  game: GameCatalogOption;
  isHidden: boolean;
  disabled?: boolean;
  onToggle: () => void;
};

/** GameTile と同じ枠に重ね、ピクトグラムの右上の角に置く。 */
export function GameVisibilityButton({
  game,
  isHidden,
  disabled = false,
  onToggle,
}: GameVisibilityButtonProps) {
  const Icon = isHidden ? Plus : Minus;

  return (
    <Button
      type="button"
      variant="bare"
      size="icon"
      aria-label={`${game.name}を${isHidden ? "表示" : "非表示"}にする`}
      disabled={disabled}
      onClick={onToggle}
      // 押せない間も、下の絵をつかませない。
      className="group absolute -top-4 left-[calc(50%+--spacing(2))] rounded-full select-none disabled:pointer-events-auto sm:left-[calc(50%+--spacing(3))]"
    >
      <span className="inline-flex size-6 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors group-enabled:group-hover:bg-accent group-enabled:group-active:bg-accent">
        <Icon className="size-4" />
      </span>
    </Button>
  );
}
