import type { ReactNode } from "react";

import { playGroundTextClassName } from "@/components/play-ground-text";
import { cn } from "@/lib/utils";

export type PlayActionButtonTone = { active: string; inactive: string };

// 押した直後も指やカーソルが乗ったままなので、オンの姿を保つ色を選ぶ。
const defaultTone: PlayActionButtonTone = {
  active:
    "bg-violet-100 text-violet-700 hover:bg-violet-200/70 focus-visible:bg-violet-200 dark:bg-violet-950/40 dark:text-violet-300 dark:focus-visible:bg-violet-900/50 dark:hover:bg-violet-900/40",
  inactive:
    "text-muted-foreground hover:bg-accent/50 hover:text-foreground focus-visible:bg-accent focus-visible:text-foreground",
};

type PlayActionButtonProps = {
  icon: ReactNode;
  label: string;
  active?: boolean;
  disabled?: boolean;
  tone?: PlayActionButtonTone;
  /** ゲームの地の上に直に置くとき。 */
  onGround?: boolean;
  overlay?: ReactNode;
  onClick: () => void;
};

export function PlayActionButton({
  icon,
  label,
  active = false,
  disabled = false,
  tone = defaultTone,
  onGround = false,
  overlay,
  onClick,
}: PlayActionButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={active || undefined}
      className={cn(
        "relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-md transition-colors focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35",
        onGround && playGroundTextClassName,
        active ? tone.active : tone.inactive,
      )}
      disabled={disabled}
      onClick={onClick}
    >
      <span aria-hidden="true" className="[&>svg]:size-6">
        {icon}
      </span>
      <span className="text-play-meta">{label}</span>
      {overlay}
    </button>
  );
}
