import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { cn } from "@/lib/utils";

export function TsumeShogiBoardWood() {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none col-start-1 col-end-4 row-start-1 row-end-4",
        tsumeShogiToneClassNames.boardSurface,
      )}
    />
  );
}
