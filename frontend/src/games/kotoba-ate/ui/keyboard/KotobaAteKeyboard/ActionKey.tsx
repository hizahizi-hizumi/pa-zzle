import type { ReactNode } from "react";
import type { KeyPressHandlers } from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

type ActionKeyProps = {
  label: string;
  tone: "edit" | "submit" | "submit-ready";
  disabled: boolean;
  handlers: KeyPressHandlers;
  children: ReactNode;
};

const toneClassNames = {
  edit: "bg-[#d3d0c6] text-[#23262b] shadow-[0_1px_0_#a9a69c]",
  submit: "bg-[#6d727a] text-[#d9dbde] shadow-[0_1px_0_#565a61]",
  "submit-ready": "bg-[#23262b] text-white shadow-[0_1px_0_#000]",
} as const satisfies Record<ActionKeyProps["tone"], string>;

export function ActionKey({
  label,
  tone,
  disabled,
  handlers,
  children,
}: ActionKeyProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      className={cn(
        "flex h-(--action-height) min-w-0 touch-manipulation select-none items-center justify-center rounded-[4px] font-bold font-sans text-[1rem] active:brightness-90",
        toneClassNames[tone],
      )}
      {...handlers}
    >
      {children}
    </button>
  );
}
