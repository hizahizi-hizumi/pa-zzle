import type { TakuzuTile } from "@/games/takuzu/puzzle/board";
import { TakuzuCellFace } from "@/games/takuzu/ui/board/TakuzuCellFace";
import { terminalSceneColorClassName } from "@/games/takuzu/ui/terminal-scene-colors";
import { cn } from "@/lib/utils";

type ScreenDigitProps = {
  tile: TakuzuTile;
  given: boolean;
};

/**
 * 文の中に添える、画面の数字1つ。画面の緑の文字は明るい地では読めないので、画面の地を小さく敷いて描く。
 * 大きさは置き場所の要素が決める。
 */
export function ScreenDigit({ tile, given }: ScreenDigitProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "block size-full rounded-[2px] bg-(--terminal-screen) p-[8%]",
        terminalSceneColorClassName,
      )}
    >
      <TakuzuCellFace cell={tile} given={given} size="figure" />
    </span>
  );
}
