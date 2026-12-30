import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useTouchTap } from "@/components/touch-tap";
import { cn } from "@/lib/utils";

type PlayRoundButtonProps = {
  icon: LucideIcon;
  accessibleName: string;
  /** 渡すと、オンとオフを切り替えるボタンになる。 */
  active?: boolean;
  disabled?: boolean;
  overlay?: ReactNode;
  onClick: () => void;
};

export function PlayRoundButton({
  icon: Icon,
  accessibleName,
  active,
  disabled = false,
  overlay,
  onClick,
}: PlayRoundButtonProps) {
  const { getTapHandlers } = useTouchTap();

  return (
    <button
      type="button"
      aria-label={accessibleName}
      aria-pressed={active}
      className={cn(
        "relative inline-flex size-12 shrink-0 items-center justify-center rounded-full outline-(length:--border-width-play-line) outline-solid outline-(--play-touch-outline,transparent) focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50",
        // 見える丸より広く押せるようにする。
        "after:absolute after:-inset-2 after:rounded-full",
        // オンとオフは、押した瞬間に切り替える。
        active === undefined && "transition-colors",
        active && !disabled
          ? "bg-play-line text-play-touch"
          : "bg-(--play-touch,var(--background)) text-(--play-given,var(--foreground)) hover:bg-[color-mix(in_oklab,var(--play-touch,var(--background))_85%,var(--play-ground-color,var(--accent)))] disabled:bg-transparent",
      )}
      disabled={disabled}
      {...getTapHandlers(onClick)}
    >
      <Icon className="size-6" strokeWidth={1.5} />
      {overlay}
    </button>
  );
}
