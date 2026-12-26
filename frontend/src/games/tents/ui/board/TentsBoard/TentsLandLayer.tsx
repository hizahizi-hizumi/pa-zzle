import { playPartStyles } from "@/components/play-part-styles";
import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
import type { TentsLand } from "@/games/tents/ui/board/land";
import { createTentsSoilPath } from "@/games/tents/ui/board/soil-path";
import { cn } from "@/lib/utils";

type TentsLandLayerProps = {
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

/** 空き地は塗らずに画面の野原とつなげ、木と草のマスだけを濃い草地で塗る。 */
export function TentsLandLayer({
  size,
  lands,
  spotlightArea,
}: TentsLandLayerProps) {
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className={cn("pointer-events-none size-full", playPartStyles.boardEdge)}
      {...(spotlightArea && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      style={{
        ...getTutorialSpotlightAreaColorStyle("var(--play-ground-color)"),
        gridRow: "2 / -1",
        gridColumn: "2 / -2",
      }}
    >
      <path
        d={`M0 0h${size}v${size}h${-size}z${createTentsSoilPath(size, lands)}`}
        fillRule="evenodd"
        className="fill-(--camp-meadow)"
      />
      <path d={createGridPath(size)} className={playPartStyles.rule} />
    </svg>
  );
}
