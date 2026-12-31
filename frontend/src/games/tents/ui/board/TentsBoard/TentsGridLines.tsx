import { playPartStyles } from "@/components/play-part-styles";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import { getTentsCellPosition } from "@/games/tents/puzzle/board";
import type { TentsCellView } from "@/games/tents/session/session";
import { cn } from "@/lib/utils";

type TentsGridLinesProps = {
  size: number;
  cells: readonly TentsCellView[];
  completed: boolean;
  /** チュートリアルの覆いを、マスの並びにだけかける。外の数字の余白まで覆うと、背景の上に板が浮いて見える。 */
  spotlightArea: boolean;
};

function createGridPath(size: number): string {
  return Array.from({ length: size - 1 }, (_, index) => index + 1)
    .map((line) => `M${line} 0v${size}M0 ${line}h${size}`)
    .join("");
}

/** 張れないと決まったマスを濃い面にし、まだ決めていない空き地を明るいひと続きの面で残す。 */
function createClosedCellsPath(
  size: number,
  cells: readonly TentsCellView[],
): string {
  return cells
    .map(({ square, placement }, cellIndex) => {
      const { row, column } = getTentsCellPosition(size, cellIndex);
      return square === "tree" || placement === "grass"
        ? `M${column} ${row}h1v1h-1z`
        : "";
    })
    .join("");
}

export function TentsGridLines({
  size,
  cells,
  completed,
  spotlightArea,
}: TentsGridLinesProps) {
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className={cn("pointer-events-none size-full", playPartStyles.boardEdge)}
      {...(spotlightArea && { [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "" })}
      style={{
        gridRow: "2 / -1",
        gridColumn: "2 / -2",
      }}
    >
      <g data-clear="vanish" className={completed ? "opacity-0" : undefined}>
        <path
          d={createClosedCellsPath(size, cells)}
          shapeRendering="crispEdges"
          className={playPartStyles.relatedFace}
        />
        <path d={createGridPath(size)} className={playPartStyles.rule} />
      </g>
    </svg>
  );
}
