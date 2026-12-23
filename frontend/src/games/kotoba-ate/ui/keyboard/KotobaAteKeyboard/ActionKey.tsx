import type { ReactNode } from "react";
import type { KeyPressHandlers } from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

type ActionKeyProps = {
  tone: "edit" | "edit-idle" | "submit" | "submit-ready" | "start";
  disabled?: boolean;
  handlers: KeyPressHandlers;
  children: ReactNode;
  overlay?: ReactNode;
};

const toneClassNames = {
  edit: "bg-[#d3d0c6] text-[#23262b] shadow-[0_1px_0_#a9a69c] active:brightness-90",
  "edit-idle": "bg-[#dedbd1] text-[#23262b]/45",
  submit:
    "bg-[#6d727a] text-[#d9dbde] shadow-[0_1px_0_#565a61] active:brightness-90",
  "submit-ready":
    "bg-[#23262b] text-white shadow-[0_1px_0_#000] active:brightness-90",
  start: "bg-[#23262b] text-white shadow-[0_1px_0_#000] active:brightness-90",
} as const satisfies Record<ActionKeyProps["tone"], string>;

export function ActionKey({
  tone,
  disabled = false,
  handlers,
  children,
  overlay,
}: ActionKeyProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-disabled={tone === "edit-idle" || undefined}
      className={cn(
        "relative flex h-(--action-height) min-w-0 touch-manipulation select-none items-center justify-center gap-1.5 rounded-[4px] font-bold font-sans text-[1rem] [&>svg]:size-4",
        toneClassNames[tone],
      )}
      {...handlers}
    >
      {children}
      {overlay}
    </button>
  );
}
