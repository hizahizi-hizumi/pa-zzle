import type { ReactNode } from "react";
import { kotobaAteSceneColorClassName } from "@/games/kotoba-ate/ui/scene-colors";
import { cn } from "@/lib/utils";

type ExampleFigureProps = {
  board: ReactNode;
  keyboard: ReactNode;
};

/** 遊び方の面の色によらず、プレイ画面と同じ地に盤面とキーを載せる。 */
export function ExampleFigure({ board, keyboard }: ExampleFigureProps) {
  return (
    <div
      className={cn(
        kotobaAteSceneColorClassName,
        "flex w-[min(100cqw,20.5rem)] flex-col gap-2 rounded-md bg-(--kotoba-ground) p-2",
      )}
    >
      <div className="h-52 [container-type:size]">{board}</div>
      {keyboard}
    </div>
  );
}
