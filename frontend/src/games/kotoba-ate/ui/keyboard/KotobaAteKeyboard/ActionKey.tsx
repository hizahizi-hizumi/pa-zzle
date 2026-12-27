import type { ReactNode } from "react";
import { PlayToolButton } from "@/components/PlayToolButton";
import type { KeyPressHandlers } from "@/games/kotoba-ate/ui/keyboard/key-press";
import { cn } from "@/lib/utils";

/** `waiting` は押せば理由を知らせ、`unavailable` は押しても何も起きない。 */
type ActionKeyState = "available" | "ready" | "waiting" | "unavailable";

type ActionKeyProps = {
  state?: ActionKeyState;
  accessibleName?: string;
  disabled?: boolean;
  handlers: KeyPressHandlers;
  children: ReactNode;
  overlay?: ReactNode;
  round?: boolean;
};

function ignoreClick() {}

export function ActionKey({
  state = "available",
  accessibleName,
  disabled = false,
  handlers,
  children,
  overlay,
  round = false,
}: ActionKeyProps) {
  return (
    // 触れた時・押し続けている間・離した時を分け、見える面のまわりの余白でも受けるので、操作はボタンの外側で受ける。
    <div
      className={cn(
        "-mx-1.5 -my-2.5 min-w-0 touch-manipulation select-none px-1.5 py-2.5",
        "[&>button]:h-(--action-height) [&>button]:text-[length:calc(var(--key-text)*0.9375)] [&_svg]:shrink-0",
        round && "[&>button]:w-(--action-height) [&>button]:rounded-full",
        !disabled &&
          state !== "unavailable" &&
          "[&:active>button]:brightness-90",
      )}
      {...(disabled ? {} : handlers)}
    >
      <PlayToolButton
        accessibleName={accessibleName}
        primary={state === "ready"}
        recessed={state === "waiting"}
        disabled={disabled}
        unavailable={state === "unavailable"}
        overlay={overlay}
        onClick={ignoreClick}
      >
        {children}
      </PlayToolButton>
    </div>
  );
}
