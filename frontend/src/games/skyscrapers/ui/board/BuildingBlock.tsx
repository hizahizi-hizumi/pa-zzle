import {
  formatPoints,
  getBuildingGeometry,
} from "@/games/skyscrapers/ui/board/building-geometry";
import { getBuildingColors } from "@/games/skyscrapers/ui/city-colors";

/** `visible` と `hidden` は、見ている外の数字の所から見えるか、手前のビルに隠れるか。 */
export type BuildingLight = "day" | "visible" | "hidden" | "evening";

type BuildingBlockProps = {
  size: number;
  height: number;
  light?: BuildingLight;
  duplicated?: boolean;
};

const WINDOW_COUNT = 4;
const WINDOW_WIDTH_RATIO = 0.6;
const WINDOW_HEIGHT_RATIO = 0.54;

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

function getLabelFill(light: BuildingLight, duplicated: boolean): string {
  if (duplicated) {
    return "var(--city-duplicated-ink)";
  }
  return light === "hidden" ? "var(--city-hidden-ink)" : "var(--city-roof-ink)";
}

const shadeByLight = {
  day: null,
  visible: null,
  hidden: "var(--city-hidden-shade)",
  evening: "var(--city-evening-shade)",
} as const satisfies Record<BuildingLight, string | null>;

const windowFillByLight = {
  day: null,
  visible: "var(--city-lit-window)",
  hidden: null,
  evening: "var(--city-evening-window)",
} as const satisfies Record<BuildingLight, string | null>;

/**
 * 階を高さの数だけ積んだ木のブロック。`LOT_UNITS` の座標の SVG の中に描く。
 * 重複の赤は屋上に、見えている光は壁と窓に出し、両方を同時に読めるようにする。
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
  const shade = shadeByLight[light];
  const litWindowFill = windowFillByLight[light];
  const visible = light === "visible";
  const windowPitch = width / WINDOW_COUNT;
  const roof = (
    <polygon
      points={formatPoints(faces.roof)}
      fill={getRoofFill(light, duplicated, colors.roof)}
    />
  );

  function renderWindows(fill: string, stepped: boolean) {
    return floors.map(({ y, height: floorHeight }, floor) => (
      <path
        key={y}
        fill={fill}
        d={Array.from({ length: WINDOW_COUNT }, (_, order) => {
          const windowWidth = windowPitch * WINDOW_WIDTH_RATIO;
          const windowHeight = floorHeight * WINDOW_HEIGHT_RATIO;
          const x =
            left + windowPitch * order + (windowPitch - windowWidth) / 2;
          const top = y + (floorHeight - windowHeight) / 2;
          return `M${x} ${top}h${windowWidth}v${windowHeight}h${-windowWidth}z`;
        }).join("")}
        {...(stepped && {
          "data-clear-part": "floor",
          "data-clear-step": floor,
        })}
      />
    ));
  }

  return (
    <>
      <polygon
        points={formatPoints(faces.sideWall)}
        fill={visible ? "var(--city-visible-side-wall)" : colors.sideWall}
      />
      <rect
        x={left}
        y={wall.y}
        width={width}
        height={wall.height}
        fill={visible ? "var(--city-visible-wall)" : colors.wall}
      />
      {renderWindows("var(--city-window)", false)}
      {!duplicated && roof}
      {shade !== null && (
        <polygon
          points={formatPoints(faces.silhouette)}
          fill={shade}
          {...(light === "evening" && { "data-clear-part": "evening" })}
        />
      )}
      {/* 重複の赤は、隠れて陰になっても同じ色のまま見せる。 */}
      {duplicated && roof}
      {litWindowFill !== null &&
        renderWindows(litWindowFill, light === "evening")}
      <text
        x={label.x}
        y={label.baseline}
        fontSize={label.fontSize}
        fontWeight={800}
        textAnchor="middle"
        fill={getLabelFill(light, duplicated)}
      >
        {height}
      </text>
    </>
  );
}
