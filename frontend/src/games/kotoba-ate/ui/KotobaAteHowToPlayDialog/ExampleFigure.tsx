import type { ReactNode } from "react";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { kotobaAteGroundDesign } from "@/games/kotoba-ate/ui/kotoba-ate-ground-design";
import { cn } from "@/lib/utils";

const boardHeightClassNames = {
  few: "h-52",
  // 回数を使い切るまでの言葉がすべて、読める大きさで並ぶ高さ。
  all: "h-86",
} as const;

type ExampleFigureProps = {
  board: ReactNode;
  keyboard: ReactNode;
  /** 並べる前の言葉の数に合わせた盤面の高さ。 */
  rows?: keyof typeof boardHeightClassNames;
};

/** 遊び方の面の色によらず、プレイ画面と同じ地に盤面とキーを載せる。 */
export function ExampleFigure({
  board,
  keyboard,
  rows = "few",
}: ExampleFigureProps) {
  return (
    <div
      {...getPlaySceneAttributes(kotobaAteGroundDesign)}
      className="flex w-[min(100cqw,20.5rem)] flex-col gap-2 rounded-md bg-play-ground p-2"
    >
      <div className={cn("[container-type:size]", boardHeightClassNames[rows])}>
        {board}
      </div>
      {keyboard}
    </div>
  );
}
