import type { ReactNode } from "react";
import { playPartStyles } from "@/components/play-part-styles";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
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
const replyTransitionClassName =
  "transition-[color,opacity] duration-(--kana-change) ease-standard motion-reduce:transition-none";

function describeContent(content: KotobaAteWordSlotContent): string {
  switch (content.type) {
    case "empty":
      return "空き";
    case "known":
      return describeKotobaAteKana(content.kana, "exact");
    case "replied":
      return describeKotobaAteKana(content.kana, content.mark);
    case "placed":
    case "waiting":
      return content.kana;
    case "pending":
      return content.romaji;
  }
}

function getKanaClassName(
  content: Exclude<KotobaAteWordSlotContent, { type: "empty" | "pending" }>,
): string {
  switch (content.type) {
    case "known":
      return knownClassName;
    case "placed":
      return placedClassName;
    case "waiting":
      return cn(
        replyTransitionClassName,
        content.known ? knownClassName : placedClassName,
      );
    case "replied":
      return cn(
        replyTransitionClassName,
        content.mark === "exact"
          ? knownClassName
          : cn(placedClassName, "opacity-0"),
      );
  }
}

/** 文字の無い場所に見せるもの（空いた場所の印か、隠れていた文字）を描かないなら `null`。 */
function getVacatedClassName(content: KotobaAteWordSlotContent): string | null {
  switch (content.type) {
    case "empty":
      return "";
    case "waiting":
      return "opacity-0";
    case "replied":
      return cn(
        replyTransitionClassName,
        "delay-(--vacated-appear-delay)",
        content.mark === "exact" && "opacity-0",
      );
    case "known":
    case "placed":
    case "pending":
      return null;
  }
}

/** 返事で文字が消えた跡に戻る、別の文字を置いて隠れていた文字。 */
function getReturningKana(
  content: KotobaAteWordSlotContent,
): KotobaAteKana | null {
  return content.type === "waiting" || content.type === "replied"
    ? content.coveredKana
    : null;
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
  const vacatedClassName = getVacatedClassName(content);
  const returningKana = getReturningKana(content);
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
      {vacatedClassName === null ? null : returningKana === null ? (
        <span
          className={cn(
            playPartStyles.slot,
            "col-start-1 row-start-1 size-[0.68em] rounded-full",
            vacatedClassName,
          )}
        />
      ) : (
        <span
          className={cn(
            "col-start-1 row-start-1",
            knownClassName,
            vacatedClassName,
          )}
        >
          <KotobaAteKanaText kana={returningKana} />
        </span>
      )}
      {content.type === "empty" ? null : content.type === "pending" ? (
        <span className="col-start-1 row-start-1 font-medium text-play-own text-[0.5em]">
          {content.romaji}
        </span>
      ) : (
        <span
          ref={kanaRef}
          className={cn("col-start-1 row-start-1", getKanaClassName(content))}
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
