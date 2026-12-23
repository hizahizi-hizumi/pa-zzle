import type { CSSProperties, ReactNode, Ref } from "react";

import { formatMake24CardName } from "@/games/make-24/ui/board/board-names";
import { getMake24KeyTargetProps } from "@/games/make-24/ui/board/use-make-24-keyboard";
import { useWorldButtons } from "@/games/make-24/ui/worlds/world-context";
import { cn } from "@/lib/utils";

type WorldCardButtonProps = {
  /** 置き場所0〜3。札の無い場所では何も描かない。 */
  index: number;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
};

/** 本番と同じ押し方・読み上げ名・キーの対象を持つ札。位置・大きさ・中身は世界が決める。 */
export function WorldCardButton({
  index,
  className,
  style,
  ref,
  children,
}: WorldCardButtonProps) {
  const { cards, selection, enabled, onPressCard, getTapHandlers } =
    useWorldButtons();
  const card = cards[index];
  if (!card) {
    return null;
  }
  return (
    <button
      ref={ref}
      type="button"
      aria-label={formatMake24CardName(card)}
      aria-pressed={selection?.cardIndex === index}
      disabled={!enabled}
      {...getMake24KeyTargetProps({ kind: "card", index })}
      {...getTapHandlers(() => onPressCard(index))}
      className={cn(
        "touch-manipulation select-none outline-none focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-current focus-visible:outline-offset-2",
        className,
      )}
      style={style}
    >
      {children}
    </button>
  );
}
