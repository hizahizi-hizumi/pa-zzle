import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { kotobaAteKeyMarkAppearances } from "@/games/kotoba-ate/ui/mark-appearance";
import { cn } from "@/lib/utils";

type KanaGlyphProps = {
  kana: KotobaAteKana;
  mark: KotobaAteMark | undefined;
  className?: string;
};

/** キーの中の1文字。調べた結果は、その文字の場所だけに付ける。 */
export function KanaGlyph({ kana, mark, className }: KanaGlyphProps) {
  const appearance = kotobaAteKeyMarkAppearances[mark ?? "unused"];
  return (
    <span
      className={cn(
        "relative flex items-center justify-center rounded-[4px]",
        appearance.kana,
        className,
      )}
    >
      {appearance.ring === null ? null : (
        <span
          className={cn(
            "absolute aspect-square h-full rounded-full",
            appearance.ring,
          )}
        />
      )}
      <span
        className={cn("relative", appearance.ring !== null && "text-[0.82em]")}
      >
        {kana}
      </span>
    </span>
  );
}
