import type { ReactNode } from "react";
import { keyFocusClassNames } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard/key-focus";
import type { KeyPressHandlers } from "@/games/kotoba-ate/ui/keyboard/key-press";
import type { KotobaAteKeyGround } from "@/games/kotoba-ate/ui/mark-appearance";
import { cn } from "@/lib/utils";

type ActionKeyTone = "edit" | "edit-idle" | "submit" | "submit-ready";

type ActionKeyProps = {
  ground: KotobaAteKeyGround;
  tone: ActionKeyTone;
  disabled?: boolean;
  handlers: KeyPressHandlers;
  children: ReactNode;
  overlay?: ReactNode;
};

const toneClassNames = {
  light: {
    edit: "bg-[#d3d0c5] text-[#23262b] active:brightness-90",
    "edit-idle": "bg-[#dedbd1] text-[#23262b]/45",
    submit: "bg-[#6d717a] text-[#e4e1d8] active:brightness-90",
    "submit-ready": "bg-[#23262b] text-white active:brightness-90",
  },
  dark: {
    edit: "bg-[#2a2e33] text-[#e9eae6] enabled:hover:bg-[#363b42] enabled:active:bg-[#454b54]",
    "edit-idle": "bg-[#22252a] text-[#e9eae6]/40",
    submit:
      "bg-[#2a2e33] text-[#868b92] enabled:hover:bg-[#363b42] enabled:active:bg-[#454b54]",
    "submit-ready":
      "bg-[#f3f4f2] text-[#18191d] enabled:hover:bg-white enabled:active:brightness-90",
  },
} as const satisfies Record<KotobaAteKeyGround, Record<ActionKeyTone, string>>;

export function ActionKey({
  ground,
  tone,
  disabled = false,
  handlers,
  children,
  overlay,
}: ActionKeyProps) {
  return (
    <button
      type="button"
      data-ka-tone={tone}
      disabled={disabled}
      aria-disabled={tone === "edit-idle" || undefined}
      className={cn(
        "relative flex h-(--action-height) min-w-0 touch-manipulation select-none items-center justify-center gap-1.5 rounded-[6px] font-semibold font-sans text-(length:--key-text) [&>svg]:size-[1em]",
        keyFocusClassNames[ground],
        toneClassNames[ground][tone],
      )}
      {...handlers}
    >
      {children}
      {overlay}
    </button>
  );
}
