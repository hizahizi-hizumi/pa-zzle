import type { ReactNode, Ref } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { useTouchTap } from "@/components/touch-tap";
import { cn } from "@/lib/utils";

type PlayKeyProps = {
  children: ReactNode;
  accessibleName?: string;
  /** `spent` は使い終えたキー、`picked` は選んだ所にもう入っているキー。 */
  state?: "spent" | "picked";
  disabled?: boolean;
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
  disabled = false,
  overlay,
  className,
  ref,
  onClick,
}: PlayKeyProps) {
  const { getTapHandlers } = useTouchTap();

  return (
    <button
      ref={ref}
      type="button"
      aria-label={accessibleName}
      aria-pressed={state === "picked" || undefined}
      className={cn(
        // 区切りの線は上と左にだけ引き、文字が中央からずれないよう、下と右に同じ太さの余白を置く。
        // 板の縁はキーの後に重ねて引くので、輪郭が縁に隠れないよう、フォーカスしたキーを縁より前に出す。
        "group/play-key relative min-w-0 border-t-(length:--border-width-play-rule) border-l-(length:--border-width-play-rule) border-play-line pt-0 pr-(--border-width-play-rule) pb-(--border-width-play-rule) pl-0 transition-colors outline-none focus-visible:z-1 focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none",
        // へこみの外の光が、へこんだキーの所だけ板の縁の外へはみ出さないようにする。
        "[--play-recess-rim:transparent]",
        state === "spent"
          ? [playPartStyles.done, playPartStyles.spentFace]
          : [
              playPartStyles.own,
              "font-semibold disabled:text-play-own/50",
              state === "picked"
                ? [playPartStyles.selectedFace, "shadow-recess"]
                : "hover:bg-play-related",
            ],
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
