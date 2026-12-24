import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { kotobaAteWordMarkAppearances } from "@/games/kotoba-ate/ui/mark-appearance";
import { kotobaAteSceneColorClassName } from "@/games/kotoba-ate/ui/scene-colors";
import { cn } from "@/lib/utils";

type MarkSymbolProps = { mark: KotobaAteMark };

const exampleKana = "あ";

export function MarkSymbol({ mark }: MarkSymbolProps) {
  const { kana, ring } = kotobaAteWordMarkAppearances[mark];
  return (
    <span
      className={cn(
        kotobaAteSceneColorClassName,
        "flex size-full items-center justify-center rounded-[3px] bg-(--kotoba-ground) font-sans text-[0.875rem] leading-none",
      )}
    >
      <span className={cn("grid place-items-center", kana, ring)}>
        {exampleKana}
      </span>
    </span>
  );
}
