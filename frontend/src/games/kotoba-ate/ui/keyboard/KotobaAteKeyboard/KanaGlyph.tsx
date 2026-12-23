import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import {
  type KotobaAteKeyGround,
  kotobaAteKeyAppearances,
} from "@/games/kotoba-ate/ui/mark-appearance";
import { cn } from "@/lib/utils";

type KanaGlyphProps = {
  kana: KotobaAteKana;
  mark: KotobaAteMark | undefined;
  ground: KotobaAteKeyGround;
  className?: string;
};

/** キーの中の1文字。調べた色は、その文字の場所だけに塗る。 */
export function KanaGlyph({ kana, mark, ground, className }: KanaGlyphProps) {
  const appearance = kotobaAteKeyAppearances[ground][mark ?? "unused"];
  return (
    <span
      data-ka-glyph={mark ?? "unused"}
      data-ka-ground={ground}
      className={cn(
        "relative flex items-center justify-center rounded-[4px]",
        appearance.kana,
        className,
        appearance.surface,
      )}
    >
      {appearance.disc ? (
        <span
          className={cn(
            "absolute aspect-square h-full rounded-full",
            appearance.disc,
          )}
        />
      ) : null}
      <span className={cn("relative", appearance.disc && "text-[0.9em]")}>
        {kana}
      </span>
    </span>
  );
}
