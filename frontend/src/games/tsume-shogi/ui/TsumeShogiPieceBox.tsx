import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { cn } from "@/lib/utils";

export function TsumeShogiPieceBox() {
  return (
    <p
      className={cn(
        "flex size-full items-start gap-[1em] font-medium text-[0.75rem] leading-[0.875rem]",
        tsumeShogiToneClassNames.boardLettering,
      )}
    >
      <span>玉方の持駒</span>
      <span>残り全部</span>
    </p>
  );
}
