import type { ReactNode } from "react";

import { slidePuzzleToneClassNames } from "@/games/slide-puzzle/ui/slide-puzzle-tone";
import { cn } from "@/lib/utils";

type SlidePuzzleTrayProps = {
  children: ReactNode;
};

export function SlidePuzzleTray({ children }: SlidePuzzleTrayProps) {
  return (
    <div
      className={cn(
        "@container relative isolate size-full p-[1%]",
        // マスの縁からタイルまでの間。遊び方の小さい盤面でも、隣のタイルとの境目が消えない太さを残す。
        "[--tile-gap:max(0.2cqw,0.75px)]",
        // 盤面を小さくしないよう、枠は外側へはみ出させて描く。
        "before:absolute before:-inset-[2.2%] before:-z-10 before:rounded-[2%]",
        "after:absolute after:inset-0 after:-z-10 after:rounded-[1%]",
        slidePuzzleToneClassNames.trayFrame,
        slidePuzzleToneClassNames.trayFloor,
      )}
    >
      {children}
    </div>
  );
}
