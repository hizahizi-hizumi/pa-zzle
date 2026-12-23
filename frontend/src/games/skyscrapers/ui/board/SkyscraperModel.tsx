import {
  buildingLeft,
  buildingWidth,
  getBuildingGeometry,
  LOT_UNITS,
} from "@/games/skyscrapers/ui/board/building-geometry";
import { getWallColor } from "@/games/skyscrapers/ui/city-colors";

type SkyscraperModelProps = {
  size: number;
  height: number;
  /** `seen` は外の数字の所から見えるビル、`evening` は全部建った街のビル。 */
  light?: "seen" | "evening" | null;
  duplicated?: boolean;
};

const windowCount = 4;
const windowPitch = buildingWidth / windowCount;
const windowWidth = windowPitch * 0.62;
const windowHeightRatio = 0.56;

const windowLefts = Array.from(
  { length: windowCount },
  (_, order) =>
    buildingLeft + windowPitch * order + (windowPitch - windowWidth) / 2,
);

function getRoofColors(
  light: SkyscraperModelProps["light"],
  duplicated: boolean,
): { fill: string; ink: string } {
  if (duplicated) {
    return {
      fill: "var(--city-duplicated-roof)",
      ink: "var(--city-duplicated-ink)",
    };
  }
  return {
    fill: light === "seen" ? "var(--city-lit-roof)" : "var(--city-roof)",
    ink: "var(--city-roof-ink)",
  };
}

/** 階の数が高さになる。 */
export function SkyscraperModel({
  size,
  height,
  light = null,
  duplicated = false,
}: SkyscraperModelProps) {
  const { roof, wall, floors } = getBuildingGeometry(size, height);
  const roofColors = getRoofColors(light, duplicated);

  function renderWindows(fill: string, lit: boolean) {
    return floors.map((floor, order) => (
      <g
        key={floor.y}
        fill={fill}
        {...(lit && {
          "data-clear-part": "floor",
          "data-clear-step": order,
        })}
      >
        {windowLefts.map((left) => (
          <rect
            key={left}
            x={left}
            y={floor.y + (floor.height * (1 - windowHeightRatio)) / 2}
            width={windowWidth}
            height={floor.height * windowHeightRatio}
          />
        ))}
      </g>
    ));
  }

  return (
    <svg
      aria-hidden="true"
      data-building={height}
      viewBox={`0 0 ${LOT_UNITS} ${LOT_UNITS}`}
      className="absolute inset-0 size-full"
    >
      <rect
        x={buildingLeft}
        y={wall.y}
        width={buildingWidth}
        height={wall.height}
        fill={getWallColor(size, height)}
      />
      {renderWindows("var(--city-window)", false)}
      {light !== null && renderWindows("var(--city-lit-window)", true)}
      <rect
        x={buildingLeft}
        y={roof.y}
        width={buildingWidth}
        height={roof.height}
        fill={roofColors.fill}
        stroke="var(--city-roof-edge)"
        strokeWidth={2}
      />
      <text
        x={LOT_UNITS / 2}
        y={roof.y + roof.height / 2}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={38}
        fontWeight={700}
        fill={roofColors.ink}
      >
        {height}
      </text>
    </svg>
  );
}
