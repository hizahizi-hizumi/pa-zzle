import type { ReactNode } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import { useTouchTap } from "@/components/touch-tap";
import { cn } from "@/lib/utils";

type PlayToolButtonProps = {
  /** 文字のほかに、旗などの印を入れてもよい。 */
  children: ReactNode;
  accessibleName?: string;
  /** 渡すと、オンとオフを切り替えるボタンになる。 */
  active?: boolean;
  /** 入力を確かめて先へ進める、画面に1つの操作。 */
  primary?: boolean;
  /** まだ押しても先へ進めない操作。 */
  recessed?: boolean;
  disabled?: boolean;
  /** フォーカスを残したまま、押せなくする。 */
  unavailable?: boolean;
  /** 文章ではなく、絵や短い印だけを載せる。 */
  round?: boolean;
  overlay?: ReactNode;
  onClick: () => void;
};

export function PlayToolButton({
  children,
  accessibleName,
  active,
  primary = false,
  recessed = false,
  disabled = false,
  unavailable = false,
  round = false,
  overlay,
  onClick,
}: PlayToolButtonProps) {
  const { getTapHandlers } = useTouchTap();

  return (
    <button
      type="button"
      aria-label={accessibleName}
      aria-pressed={active}
      aria-disabled={unavailable || undefined}
      className={cn(
        "relative flex h-12 w-full items-center justify-center gap-2 font-ui font-medium text-[0.9375rem] outline-(length:--border-width-play-line) outline-solid outline-(--play-touch-outline,transparent) focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
        // 見える面より広く押せるようにする。
        "after:absolute after:-inset-y-2.5 after:inset-x-0",
        // オンとオフは、押した瞬間に切り替える。
        active === undefined && "transition-colors",
        playPartStyles.touch,
        active || primary
          ? "bg-play-line text-play-touch"
          : recessed
            ? [
                // へこみと薄い字だけで見せ、押せない間の薄さを重ねない。
                playPartStyles.slot,
                "text-play-done disabled:opacity-100",
              ]
            : [
                playPartStyles.touchHover,
                "text-play-given disabled:bg-transparent aria-disabled:pointer-events-none aria-disabled:bg-transparent aria-disabled:opacity-50",
              ],
        round && "rounded-full",
      )}
      disabled={disabled}
      {...getTapHandlers(onClick)}
    >
      {children}
      {overlay}
    </button>
  );
}
