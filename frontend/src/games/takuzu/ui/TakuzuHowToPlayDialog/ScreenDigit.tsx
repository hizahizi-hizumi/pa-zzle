import { playPartStyles } from "@/components/play-part-styles";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { TakuzuTile } from "@/games/takuzu/puzzle/board";
import { TakuzuCellFace } from "@/games/takuzu/ui/board/TakuzuCellFace";
import { takuzuGroundDesign } from "@/games/takuzu/ui/takuzu-ground-design";
import { cn } from "@/lib/utils";

type ScreenDigitProps = {
  tile: TakuzuTile;
  given: boolean;
};

export function ScreenDigit({ tile, given }: ScreenDigitProps) {
  return (
    <span
      {...getPlaySceneAttributes(takuzuGroundDesign)}
      aria-hidden="true"
      className={cn(
        "block size-full rounded-[2px] bg-play-board p-[4%]",
        given ? playPartStyles.given : playPartStyles.own,
      )}
    >
      <TakuzuCellFace cell={tile} given={given} size="symbol" />
    </span>
  );
}
