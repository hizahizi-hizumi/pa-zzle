import type { CSSProperties, ReactNode, Ref } from "react";

import {
  type Make24Operator,
  make24Operators,
} from "@/games/make-24/puzzle/operator";
import { make24OperatorNames } from "@/games/make-24/ui/board/board-names";
import { getMake24KeyTargetProps } from "@/games/make-24/ui/board/use-make-24-keyboard";
import { useWorldButtons } from "@/games/make-24/ui/worlds/world-context";
import { cn } from "@/lib/utils";

type WorldOperatorButtonProps = {
  operator: Make24Operator;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
};

/** 本番と同じ押し方・読み上げ名・キーの対象を持つ記号。位置・大きさ・中身は世界が決める。 */
export function WorldOperatorButton({
  operator,
  className,
  style,
  ref,
  children,
}: WorldOperatorButtonProps) {
  const { selection, enabled, onPressOperator, getTapHandlers } =
    useWorldButtons();
  return (
    <button
      ref={ref}
      type="button"
      aria-label={make24OperatorNames[operator]}
      aria-pressed={selection?.operator === operator}
      disabled={!enabled}
      {...getMake24KeyTargetProps({
        kind: "operator",
        index: make24Operators.indexOf(operator),
      })}
      {...getTapHandlers(() => onPressOperator(operator))}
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
