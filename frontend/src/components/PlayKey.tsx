import { type ReactNode, type Ref, useContext } from "react";

import { PlayKeyTapContext } from "@/components/play-key-tap";
import { playPartStyles } from "@/components/play-part-styles";
import { useTouchTap } from "@/components/touch-tap";
import { cn } from "@/lib/utils";

const characterWeightClassNames = {
  small: "font-bold",
  regular: "font-semibold",
  large: "font-medium",
} as const;

type PlayKeyProps = {
  children: ReactNode;
  accessibleName?: string;
  /** `spent` は使い終えたキー、`picked` は選んだ所にもう入っているキー。 */
  state?: "spent" | "picked";
  /** 字の大きさ。線の太さがそろうよう、大きい字ほど細くする。 */
  characterSize?: keyof typeof characterWeightClassNames;
  disabled?: boolean;
  /**
   * `disabled` と同じ見た目で押せなくするが、触れたことは受ける。前のキーを押すと押せるようになるキーに渡すと、
   * 前の指を離す前に触れても抜けない。
   */
  unavailable?: boolean;
  overlay?: ReactNode;
  /** 高さと文字の大きさだけを渡す。 */
  className?: string;
  ref?: Ref<HTMLButtonElement>;
  onClick: () => void;
};

export function PlayKey({
  children,
  accessibleName,
  state,
  characterSize = "regular",
  disabled = false,
  unavailable = false,
  overlay,
  className,
  ref,
  onClick,
}: PlayKeyProps) {
  const ownTap = useTouchTap();
  const getTapHandlers = useContext(PlayKeyTapContext) ?? ownTap.getTapHandlers;

  return (
    <button
      ref={ref}
      type="button"
      aria-label={accessibleName}
      aria-pressed={state === "picked" || undefined}
      aria-disabled={unavailable || undefined}
      className={cn(
        // 区切りの線は上と左にだけ引き、文字が中央からずれないよう、下と右に同じ太さの余白を置く。
        "group/play-key relative min-w-0 border-t-(length:--border-width-play-rule) border-l-(length:--border-width-play-rule) border-play-rule-strong pt-0 pr-(--border-width-play-rule) pb-(--border-width-play-rule) pl-0 transition-colors outline-none focus-visible:z-1 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none",
        state === "spent"
          ? [playPartStyles.done, playPartStyles.slot]
          : [
              playPartStyles.touch,
              playPartStyles.own,
              "disabled:border-transparent disabled:bg-transparent disabled:text-play-own/50",
              unavailable
                ? "border-transparent bg-transparent text-play-own/50"
                : state === "picked"
                  ? playPartStyles.selectedFace
                  : playPartStyles.touchHover,
            ],
        state !== "spent" && characterWeightClassNames[characterSize],
        className,
        // 文字サイズのクラスは後ろに置くと cn が leading-none を外すため、className の後に置く。
        // 行の高さがキーの高さを超えると、ブラウザは文字を中央ではなく上端から置く。
        "leading-none",
      )}
      disabled={disabled}
      {...getTapHandlers(onClick)}
    >
      {children}
      {overlay}
    </button>
  );
}
