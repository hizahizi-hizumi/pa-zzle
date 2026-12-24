import type { ReactNode } from "react";
import { keyFocusClassName } from "@/games/kotoba-ate/ui/keyboard/key-focus";
import type { KeyPressHandlers } from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

type ActionKeyTone = "edit" | "edit-idle" | "submit" | "submit-ready";

type ActionKeyProps = {
  tone: ActionKeyTone;
  disabled?: boolean;
  handlers: KeyPressHandlers;
  children: ReactNode;
  overlay?: ReactNode;
};

const toneClassNames = {
  edit: "bg-(--kotoba-key-base) text-(--kotoba-key-ink) enabled:active:brightness-90",
  "edit-idle": "bg-(--kotoba-key-base) text-(--kotoba-key-idle)",
  submit:
    "bg-(--kotoba-submit-idle) text-(--kotoba-on-known) enabled:active:brightness-90",
  "submit-ready":
    "bg-(--kotoba-submit) text-(--kotoba-on-known) enabled:active:brightness-90",
} as const satisfies Record<ActionKeyTone, string>;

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
        "relative flex h-(--action-height) min-w-0 touch-manipulation select-none items-center justify-center gap-1.5 rounded-[6px] font-semibold font-sans text-(length:--key-text) [&>svg]:size-[1em]",
        keyFocusClassName,
        toneClassNames[tone],
      )}
      {...handlers}
    >
      {children}
      {overlay}
    </button>
  );
}
