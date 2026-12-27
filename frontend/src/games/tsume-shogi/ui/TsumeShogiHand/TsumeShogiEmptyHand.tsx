import { tsumeShogiToneClassNames } from "@/games/tsume-shogi/ui/tsume-shogi-tone";
import { cn } from "@/lib/utils";

export function TsumeShogiEmptyHand() {
  return (
    <p
      className={cn(
        "flex flex-1 items-center justify-end gap-[1em] whitespace-nowrap font-medium text-[0.75rem]",
        tsumeShogiToneClassNames.boardLettering,
      )}
    >
      <span aria-hidden="true">攻方の持駒</span>
      <span>なし</span>
    </p>
  );
}
