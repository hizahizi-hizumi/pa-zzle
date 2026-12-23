import { ShikakuBoard } from "@/games/shikaku/ui/board/ShikakuBoard";
import type { ShikakuFigure } from "@/games/shikaku/ui/ShikakuHowToPlayDialog/figure-boards";
import { cn } from "@/lib/utils";

type HowToPlayFigureProps = {
  figure: ShikakuFigure;
  size: "goal" | "example";
  label: string;
};

const sizeClassNames = {
  goal: "w-60 lg:w-80",
  example: "w-33 lg:w-42",
} as const satisfies Record<HowToPlayFigureProps["size"], string>;

function ignoreOperation() {}

export function HowToPlayFigure({ figure, size, label }: HowToPlayFigureProps) {
  const { board, rectangles } = figure;
  return (
    <div
      role="img"
      aria-label={label}
      // 盤の外に出る縁の分だけ、まわりを空ける。
      className={cn("m-2.5 shrink-0", sizeClassNames[size])}
      style={{ aspectRatio: `${board.columns} / ${board.rows}` }}
    >
      <div aria-hidden="true" inert className="size-full">
        <ShikakuBoard
          board={board}
          rectangles={rectangles}
          interactionDisabled
          completed={size === "goal"}
          onDrawRectangle={ignoreOperation}
          onRemoveRectangle={ignoreOperation}
        />
      </div>
    </div>
  );
}
