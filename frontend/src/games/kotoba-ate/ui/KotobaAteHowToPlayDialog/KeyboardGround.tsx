import type { ReactNode } from "react";
import { useWideScreen } from "@/games/kotoba-ate/ui/keyboard/use-wide-screen";
import { cn } from "@/lib/utils";

type KeyboardGroundProps = { children: ReactNode };

/** 狭い画面の文字のキーは明るい地に合わせた色なので、遊び方の面の色によらず、プレイ画面と同じ地に載せる。 */
export function KeyboardGround({ children }: KeyboardGroundProps) {
  const wide = useWideScreen();
  return (
    <div className={cn("w-full", !wide && "rounded-md bg-[#e6e3da] p-1.5")}>
      {children}
    </div>
  );
}
