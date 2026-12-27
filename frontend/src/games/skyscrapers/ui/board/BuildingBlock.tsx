import { playPartStyles } from "@/components/play-part-styles";
import { getBuildingGeometry } from "@/games/skyscrapers/ui/board/building-geometry";

/** `hidden` は、見ている外の数字の所から、手前のビルに隠れて見えないビル。`completed` は、屋上を一度光らせられる形で描く。 */
export type BuildingLight = "day" | "hidden" | "completed";

type BuildingBlockProps = {
  size: number;
  height: number;
  light?: BuildingLight;
  duplicated?: boolean;
};

function getRoofClassName(light: BuildingLight, duplicated: boolean): string {
  if (duplicated) {
    return playPartStyles.wrongFace;
  }
  return light === "hidden" ? "fill-(--city-hidden-roof)" : "fill-play-own";
}

/** 真上から見たビル。`LOT_UNITS` の座標の SVG の中に描く。 */
export function BuildingBlock({
  size,
  height,
  light = "day",
  duplicated = false,
}: BuildingBlockProps) {
  const { roof, shadow, label } = getBuildingGeometry(size, height);
  const roofRect = {
    x: roof.start,
    y: roof.start,
    width: roof.side,
    height: roof.side,
  };

  return (
    <>
      <path
        data-building-shadow=""
        d={shadow}
        fill={
          light === "hidden"
            ? "var(--city-hidden-shadow)"
            : "var(--city-shadow)"
        }
      />
      <g data-building-roof="">
        <rect {...roofRect} className={getRoofClassName(light, duplicated)} />
        {light === "completed" && (
          <rect
            {...roofRect}
            data-clear-part="roof"
            className={playPartStyles.touch}
            opacity={0}
          />
        )}
        <text
          x={label.x}
          y={label.baseline}
          fontSize={label.fontSize}
          textAnchor="middle"
          className={playPartStyles.onFilledFace}
        >
          {height}
        </text>
      </g>
    </>
  );
}
