import { tsumeShogiToneClassNames as tone } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { tsumeShogiWoodTextures } from "@/games/tsume-shogi/ui/wood-texture";
import { cn } from "@/lib/utils";

export function TsumeShogiBoardWood() {
  const woodImage = `url("${tsumeShogiWoodTextures.boardTop}")`;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none relative col-start-1 col-end-4 row-start-1 row-end-5 grid grid-rows-[minmax(0,1fr)_var(--board-thickness)]",
        tone.boardShadow,
      )}
    >
      <div
        className={cn("relative bg-size-[100%_100%]", tone.boardSurface)}
        style={{ backgroundImage: woodImage }}
      >
        <span
          className={cn("absolute inset-0", tone.boardSheen, tone.boardChamfer)}
        />
      </div>
      <div
        className={cn(
          "relative bg-size-[100%_auto] bg-bottom",
          tone.boardSurface,
        )}
        style={{ backgroundImage: woodImage }}
      >
        <span className={cn("absolute inset-0", tone.boardSide)} />
      </div>
    </div>
  );
}
