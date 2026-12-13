import { TsumeShogiBoardLettering } from "@/games/tsume-shogi/ui/TsumeShogiPieceBox/TsumeShogiBoardLettering";
import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { cn } from "@/lib/utils";

export function TsumeShogiPieceBox() {
  return (
    <p
      className={cn(
        "flex size-full items-end gap-2 pb-1 text-play-meta",
        tsumeShogiToneClassNames.pieceBoxLabel,
      )}
    >
      <TsumeShogiBoardLettering text="玉方の持駒" />
      <TsumeShogiBoardLettering text="残り全部" />
    </p>
  );
}
