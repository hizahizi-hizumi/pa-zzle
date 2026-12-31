import type { ReactNode } from "react";
import { playPartStyles } from "@/components/play-part-styles";
import { usePassedKanaTint } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/CurrentWord/WordSlot/use-passed-kana-tint";
import { KotobaAteKanaText } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/KotobaAteKanaText";
import type {
  KotobaAteWordSlotContent,
  KotobaAteWordSlotView,
} from "@/games/kotoba-ate/ui/board/word-slot-view";
import { knownKanaWeightClassName } from "@/games/kotoba-ate/ui/kana-font";
import { keyFocusClassName } from "@/games/kotoba-ate/ui/keyboard/key-focus";
import { useReleaseHandlers } from "@/games/kotoba-ate/ui/keyboard/key-press";
import { describeKotobaAteKana } from "@/games/kotoba-ate/ui/mark-names";
import { cn } from "@/lib/utils";

type WordSlotProps = {
  view: KotobaAteWordSlotView;
  position: number;
  disabled: boolean;
  /** この場所の文字を打って通り過ぎた操作。通り過ぎていなければ `null`。 */
  passedOperationId: number | null;
  onPress: () => void;
  overlay?: ReactNode;
};

const knownClassName = `${knownKanaWeightClassName} text-play-given`;
const placedClassName = "font-medium text-play-own";

function describeContent(content: KotobaAteWordSlotContent): string {
  switch (content.type) {
    case "empty":
      return "空き";
    case "known":
      return describeKotobaAteKana(content.kana, "exact");
    case "placed":
      return content.kana;
    case "pending":
      return content.romaji;
  }
}

export function WordSlot({
  view: { content, receivesNextKana },
  position,
  passedOperationId,
  disabled,
  onPress,
  overlay,
}: WordSlotProps) {
  const pressHandlers = useReleaseHandlers(onPress);
  const kanaRef = usePassedKanaTint(passedOperationId);
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={`${position}文字目 ${describeContent(content)}`}
      aria-current={receivesNextKana || undefined}
      className={cn(
        "relative grid touch-manipulation select-none place-items-center",
        keyFocusClassName,
      )}
      {...pressHandlers}
    >
      {content.type === "empty" ? (
        <span
          className={cn(
            playPartStyles.slot,
            "col-start-1 row-start-1 size-[0.68em] rounded-full",
          )}
        />
      ) : content.type === "pending" ? (
        <span className="col-start-1 row-start-1 font-medium text-play-own text-[0.5em]">
          {content.romaji}
        </span>
      ) : (
        <span
          ref={kanaRef}
          className={cn(
            "col-start-1 row-start-1",
            content.type === "known" ? knownClassName : placedClassName,
          )}
        >
          <KotobaAteKanaText kana={content.kana} />
        </span>
      )}
      {content.type === "placed" && content.coveredKana !== null ? (
        <span
          aria-hidden="true"
          className={cn(
            knownClassName,
            "absolute top-0 -translate-y-1/2 text-[0.24em]",
          )}
        >
          {content.coveredKana}
        </span>
      ) : null}
      {receivesNextKana ? (
        <span className="absolute bottom-0 h-[3px] w-[0.6em] bg-play-own" />
      ) : null}
      {overlay}
    </button>
  );
}
