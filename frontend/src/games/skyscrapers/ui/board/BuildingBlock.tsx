import {
  formatPoints,
  getBuildingGeometry,
  type WallGeometry,
} from "@/games/skyscrapers/ui/board/building-geometry";
import { getBuildingColors } from "@/games/skyscrapers/ui/city-colors";

/**
 * `visible` と `hidden` は、見ている外の数字の所から見えるか、手前のビルに隠れるか。
 * `completed` は、下の階の窓から順に明かりをともせる形で描く。
 */
export type BuildingLight = "day" | "visible" | "hidden" | "completed";

type BuildingBlockProps = {
  size: number;
  height: number;
  light?: BuildingLight;
  duplicated?: boolean;
};

const WINDOW_COUNT = 3;
const WINDOW_WIDTH_RATIO = 0.6;
const WINDOW_HEIGHT_RATIO = 0.54;
const ROOF_EDGE_WIDTH = 1.6;

function getRoofFill(
  light: BuildingLight,
  duplicated: boolean,
  roof: string,
): string {
  if (duplicated) {
    return "var(--city-duplicated-roof)";
  }
  return light === "visible" ? "var(--city-visible-roof)" : roof;
}

/**
 * 高さの数だけ窓の段があるビル。`LOT_UNITS` の座標の SVG の中に描く。
 * 重複の赤は屋上に、見えている印は窓とほかの屋上に出し、両方を同時に読めるようにする。
 */
export function BuildingBlock({
  size,
  height,
  light = "day",
  duplicated = false,
}: BuildingBlockProps) {
  const { tallness, left, width, wall, floors, label, ...faces } =
    getBuildingGeometry(size, height);
  const colors = getBuildingColors(tallness);
  const windowPitch = width / WINDOW_COUNT;
  const roof = (
    <polygon
      data-roof={duplicated ? undefined : ""}
      points={formatPoints(faces.roof)}
      fill={getRoofFill(light, duplicated, colors.roof)}
      stroke={colors.wall}
      strokeWidth={ROOF_EDGE_WIDTH}
      strokeLinejoin="round"
    />
  );

  function getWindowPath({ y, height: floorHeight }: WallGeometry): string {
    const windowWidth = windowPitch * WINDOW_WIDTH_RATIO;
    const windowHeight = floorHeight * WINDOW_HEIGHT_RATIO;
    const top = y + (floorHeight - windowHeight) / 2;
    return Array.from({ length: WINDOW_COUNT }, (_, order) => {
      const x = left + windowPitch * order + (windowPitch - windowWidth) / 2;
      return `M${x} ${top}h${windowWidth}v${windowHeight}h${-windowWidth}z`;
    }).join("");
  }

  return (
    <>
      <polygon points={formatPoints(faces.sideWall)} fill={colors.sideWall} />
      <rect
        x={left}
        y={wall.y}
        width={width}
        height={wall.height}
        fill={colors.wall}
      />
      <path
        data-windows=""
        fill={
          light === "visible" ? "var(--city-lit-window)" : "var(--city-window)"
        }
        d={floors.map(getWindowPath).join("")}
      />
      {light === "completed" &&
        floors.map((floor, step) => (
          <path
            key={floor.y}
            data-clear-part="floor"
            data-clear-step={step}
            fill="var(--city-lit-window)"
            d={getWindowPath(floor)}
          />
        ))}
      {!duplicated && roof}
      {light === "hidden" && (
        <polygon
          points={formatPoints(faces.silhouette)}
          fill="var(--city-hidden-shade)"
        />
      )}
      {/* 重複の赤は、隠れて陰になっても同じ色のまま見せる。 */}
      {duplicated && roof}
      {light === "completed" && (
        <polygon
          data-clear-part="roof"
          points={formatPoints(faces.roof)}
          fill="var(--city-visible-roof)"
          stroke={colors.wall}
          strokeWidth={ROOF_EDGE_WIDTH}
          strokeLinejoin="round"
        />
      )}
      <text
        x={label.x}
        y={label.baseline}
        fontSize={label.fontSize}
        fontWeight={700}
        textAnchor="middle"
        fill={
          duplicated ? "var(--city-duplicated-ink)" : "var(--city-roof-ink)"
        }
      >
        {height}
      </text>
    </>
  );
}
