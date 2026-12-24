import {
  type FloorGeometry,
  formatPoints,
  getBuildingGeometry,
} from "@/games/skyscrapers/ui/board/building-geometry";
import { getBuildingColors } from "@/games/skyscrapers/ui/city-colors";

/**
 * `visible` と `hidden` は、見ている外の数字の所から見えるか、手前のビルに隠れるか。
 * `completed` は、下の階から順に明かりをともせる形で描く。
 */
export type BuildingLight = "day" | "visible" | "hidden" | "completed";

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
  const visible = light === "visible";
  const windowPitch = width / WINDOW_COUNT;
  const roof = (
    <polygon
      data-roof={duplicated ? undefined : ""}
      points={formatPoints(faces.roof)}
      fill={getRoofFill(light, duplicated, colors.roof)}
    />
  );

  function getWindowPath({ y, height: floorHeight }: FloorGeometry): string {
    const windowWidth = windowPitch * WINDOW_WIDTH_RATIO;
    const windowHeight = floorHeight * WINDOW_HEIGHT_RATIO;
    const top = y + (floorHeight - windowHeight) / 2;
    return Array.from({ length: WINDOW_COUNT }, (_, order) => {
      const x = left + windowPitch * order + (windowPitch - windowWidth) / 2;
      return `M${x} ${top}h${windowWidth}v${windowHeight}h${-windowWidth}z`;
    }).join("");
  }

  const windowsPath = floors.map(getWindowPath).join("");

  /** 階ごとに壁を塗り分けると境目に下の色が透けるので、どの階の壁も地面まで塗る。 */
  function renderLitWall(floor: FloorGeometry, step: number) {
    return (
      <g key={floor.y} data-clear-part="floor" data-clear-step={step}>
        <polygon
          points={formatPoints(floor.risenSideWall)}
          fill="var(--city-visible-side-wall)"
        />
        <rect
          x={left}
          y={floor.risenWall.y}
          width={width}
          height={floor.risenWall.height}
          fill="var(--city-visible-wall)"
        />
      </g>
    );
  }

  function renderLitWindows(floor: FloorGeometry, step: number) {
    return (
      <path
        key={floor.y}
        data-clear-part="floor"
        data-clear-step={step}
        fill="var(--city-lit-window)"
        d={getWindowPath(floor)}
      />
    );
  }

  return (
    <>
      <polygon
        data-side-wall=""
        points={formatPoints(faces.sideWall)}
        fill={visible ? "var(--city-visible-side-wall)" : colors.sideWall}
      />
      <rect
        data-wall=""
        x={left}
        y={wall.y}
        width={width}
        height={wall.height}
        fill={visible ? "var(--city-visible-wall)" : colors.wall}
      />
      <path data-windows="" fill="var(--city-window)" d={windowsPath} />
      {!duplicated && roof}
      {light === "hidden" && (
        <polygon
          points={formatPoints(faces.silhouette)}
          fill="var(--city-hidden-shade)"
        />
      )}
      {/* 重複の赤は、隠れて陰になっても同じ色のまま見せる。 */}
      {duplicated && roof}
      {light === "visible" && (
        <path fill="var(--city-lit-window)" d={windowsPath} />
      )}
      {light === "completed" && (
        <>
          {floors.map(renderLitWall)}
          {floors.map(renderLitWindows)}
          <polygon
            data-clear-part="roof"
            points={formatPoints(faces.roof)}
            fill="var(--city-completed-roof)"
          />
        </>
      )}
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
