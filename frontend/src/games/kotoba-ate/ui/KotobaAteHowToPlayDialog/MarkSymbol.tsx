import { getPlaySceneAttributes } from "@/components/play-scene";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { kotobaAteGroundDesign } from "@/games/kotoba-ate/ui/kotoba-ate-ground-design";
import { kotobaAteWordMarkAppearances } from "@/games/kotoba-ate/ui/mark-appearance";
import { cn } from "@/lib/utils";

type MarkSymbolProps = { mark: KotobaAteMark };

const exampleKana = "あ";

export function MarkSymbol({ mark }: MarkSymbolProps) {
  const { kana, ring } = kotobaAteWordMarkAppearances[mark];
  return (
    <span
      {...getPlaySceneAttributes(kotobaAteGroundDesign)}
      className="flex size-full items-center justify-center rounded-[3px] bg-play-ground font-ui text-[0.875rem] leading-none"
    >
      <span className={cn("grid place-items-center", kana, ring)}>
        {exampleKana}
      </span>
    </span>
  );
}
