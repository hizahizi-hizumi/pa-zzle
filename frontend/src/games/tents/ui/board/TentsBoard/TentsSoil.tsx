import { playPartStyles } from "@/components/play-part-styles";
import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import type { TentsLand } from "@/games/tents/ui/board/land";
import { createTentsSoilPath } from "@/games/tents/ui/board/soil-path";
import { tentsGroundDesign } from "@/games/tents/ui/tents-ground-design";

type TentsSoilProps = {
  size: number;
  lands: readonly TentsLand[];
  /** チュートリアルの覆いを、マスの並びにだけかける。外の数字の余白まで覆うと、背景の上に板が浮いて見える。 */
  spotlightArea: boolean;
};

function createGridPath(size: number): string {
  return Array.from({ length: size - 1 }, (_, index) => index + 1)
    .map((line) => `M${line} 0v${size}M0 ${line}h${size}`)
    .join("");
}

/** 空き地だけを塗り、野原のマスは抜いて、画面の野原とつなげる。 */
export function TentsSoil({ size, lands, spotlightArea }: TentsSoilProps) {
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="pointer-events-none size-full overflow-hidden rounded-lg"
      {...(spotlightArea && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      style={{
        ...getTutorialSpotlightAreaColorStyle(
          tentsGroundDesign.partColors.board,
        ),
        gridRow: "2 / -1",
        gridColumn: "2 / -2",
      }}
    >
      <path
        d={createTentsSoilPath(size, lands)}
        className={playPartStyles.board}
      />
      <path d={createGridPath(size)} className={playPartStyles.rule} />
    </svg>
  );
}
