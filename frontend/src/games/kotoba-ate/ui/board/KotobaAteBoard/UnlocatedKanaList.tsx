import type { ReactNode } from "react";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  clearedSurroundingsClassName,
  markClearPart,
} from "@/games/kotoba-ate/ui/board/clear/clear-parts";
import { UnlocatedKanaButton } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/UnlocatedKanaList/UnlocatedKanaButton";
import { useSlideIntoPlace } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/UnlocatedKanaList/use-slide-into-place";
import type { KotobaAteUnlocatedKanaView } from "@/games/kotoba-ate/ui/board/list-unlocated-kana-views";
import { cn } from "@/lib/utils";

type UnlocatedKanaListProps = {
  kanaViews: readonly KotobaAteUnlocatedKanaView[];
  disabled: boolean;
  cleared: boolean;
  onPress: (kana: KotobaAteKana) => void;
  renderKanaOverlay?: (kana: KotobaAteKana) => ReactNode;
};

export function UnlocatedKanaList({
  kanaViews,
  disabled,
  cleared,
  onPress,
  renderKanaOverlay,
}: UnlocatedKanaListProps) {
  const listRef = useSlideIntoPlace(kanaViews.map(({ id }) => id).join());
  return (
    <div
      ref={listRef}
      role="group"
      aria-label="場所の決まらない文字"
      {...markClearPart("surroundings")}
      className={cn(
        "mt-[calc(var(--unit)*8)] flex h-[calc(var(--unit)*40)] shrink-0 items-center justify-center",
        cleared && clearedSurroundingsClassName,
      )}
    >
      {kanaViews.map(({ id, kana, placedInCurrentWord }) => (
        <UnlocatedKanaButton
          key={id}
          kana={kana}
          placedInCurrentWord={placedInCurrentWord}
          disabled={disabled}
          onPress={() => onPress(kana)}
          overlay={placedInCurrentWord ? null : renderKanaOverlay?.(kana)}
        />
      ))}
    </div>
  );
}
