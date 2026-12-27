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

const V: string = (globalThis as { __v?: { b?: string } }).__v?.b ?? "P";

function FlatBuilding({ size, height, light = "day", duplicated = false }: BuildingBlockProps) {
  const lit = light === "visible" || light === "completed";
  const body = duplicated
    ? "var(--play-wrong)"
    : light === "hidden"
      ? "var(--play-wall)"
      : "var(--play-own-color)";
  const white = "var(--play-touch)";
  const text = (x: number, y: number, fontSize: number, fill = white) => (
    <text x={x} y={y + fontSize * 0.36} fontSize={fontSize} fontWeight={700} textAnchor="middle" fill={fill}>
      {height}
    </text>
  );
  if (V === "C") {
    const reach = 6 + ((height - 1) / Math.max(size - 1, 1)) * 30;
    const [l, t, w] = [14, 14, 46];
    return (
      <>
        <path
          d={`M${l + w} ${t}l${reach} ${reach}v${w}h${-w}l${-reach} ${-reach}z`}
          fill="var(--play-line-color)"
          opacity={0.32}
        />
        <rect x={l} y={t} width={w} height={w} fill={lit ? white : body} />
        {text(l + w / 2, t + w / 2, 36, lit ? "var(--play-own-color)" : white)}
      </>
    );
  }
  const base = 91;
  if (V === "A") {
    const roof = 36;
    const floor = 48 / size;
    const wall = floor * height;
    const w = 62;
    const l = 50 - w / 2;
    return (
      <>
        <rect x={l} y={base - wall} width={w} height={wall} fill={body} />
        {Array.from({ length: height }, (_, k) => (
          <rect
            // biome-ignore lint/suspicious/noArrayIndexKey: 試作
            key={k}
            x={l + 7}
            y={base - floor * (k + 1) + floor * 0.3}
            width={w - 14}
            height={floor * 0.4}
            fill={white}
            opacity={lit ? 1 : 0.28}
          />
        ))}
        <rect x={l} y={base - wall - roof} width={w} height={roof} fill={duplicated ? body : "color-mix(in oklab, var(--play-own-color) 22%, white)"} />
        {text(50, base - wall - roof / 2, 36, duplicated ? white : "var(--play-given)")}
      </>
    );
  }
  if (V === "P" || V === "Q" || V === "R") {
    const w = V === "Q" ? 94 : 76;
    const l = 50 - w / 2;
    const base0 = 41;
    const step = 52 / Math.max(size - 1, 1);
    const top = 100 - base0 - step * (height - 1);
    const ww = w * 0.17;
    const gap = (w - ww * 3) / 4;
    const floors = Array.from({ length: height - 1 }, (_, k) =>
      [0, 1, 2]
        .map((c) => `M${l + gap + c * (ww + gap)} ${100 - base0 - step * k - step * 0.62}h${ww}v${step * 0.5}h${-ww}z`)
        .join(""),
    );
    return (
      <>
        <rect x={l} y={top} width={w} height={100 - top} fill={body} />
        <path
          data-windows=""
          d={floors.join("")}
          fill={
            light === "visible"
              ? white
              : V === "R"
                ? "transparent"
                : light === "hidden"
                  ? "rgb(0 0 0 / 0.12)"
                  : "rgb(0 0 0 / 0.3)"
          }
        />
        {light === "completed" &&
          floors.map((d, k) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 試作
            <path key={k} data-clear-part="floor" data-clear-step={k} d={d} fill={white} />
          ))}
        {text(50, 100 - base0 / 2, 39)}
      </>
    );
  }
  if (V[0] === "N") {
    const [, kind, wide] = V;
    const w = wide === "w" ? 94 : wide === "m" ? 76 : 60;
    const l = 50 - w / 2;
    const ground = 100;
    const base0 = 40;
    const top1 = 7;
    const step = (100 - top1 - base0) / Math.max(size - 1, 1);
    const top = ground - base0 - step * (height - 1);
    const digitY = kind === "t" ? top + base0 / 2 + 1 : ground - base0 / 2;
    const cols = kind === "2" ? 2 : 3;
    const win = kind === "2" || kind === "3";
    const line = kind === "f";
    const d = Array.from({ length: height - 1 }, (_, k) => {
      const y = ground - base0 - step * (k + 1) + step * 0.42;
      if (line) return `M${l} ${ground - base0 - step * k - 0.8}h${w}v1.6h${-w}z`;
      const gap = w * 0.16;
      const ww = (w - gap * (cols + 1)) / cols;
      return Array.from({ length: cols }, (_, c) => `M${l + gap + c * (ww + gap)} ${y}h${ww}v${step * 0.5}h${-ww}z`).join("");
    }).join("");
    return (
      <>
        <rect x={l} y={top} width={w} height={ground - top} fill={body} />
        {(win || line) && <path d={d} fill={line ? "var(--play-ground-color)" : white} opacity={line ? 1 : lit ? 1 : 0.42} />}
        {text(50, digitY, 38)}
      </>
    );
  }
  if (V === "S" || V === "T") {
    const w = V === "S" ? 52 : 58;
    const l = 50 - w / 2;
    const ground = V === "S" ? 100 : 93;
    const topFloor = 38;
    const step = (V === "S" ? 50 : 46) / Math.max(size - 1, 1);
    const top = ground - topFloor - step * (height - 1);
    const pitch = (w - 6) / 3;
    const windows = Array.from({ length: height - 1 }, (_, k) =>
      [0, 1, 2]
        .map((c) => {
          const ww = pitch * 0.56;
          return `M${l + 3 + pitch * c + (pitch - ww) / 2} ${top + topFloor + step * k}h${ww}v${step * 0.5}h${-ww}z`;
        })
        .join(""),
    ).join("");
    return (
      <>
        <rect x={l} y={top} width={w} height={ground - top} fill={body} />
        <path d={windows} fill={white} opacity={lit ? 1 : 0.38} />
        {text(50, top + topFloor / 2 + 1, 36)}
      </>
    );
  }
  const w = V === "B" ? 56 : 56;
  const l = 50 - w / 2;
  const topFloor = 41;
  const floor = 42 / Math.max(size - 1, 1);
  const total = topFloor + floor * (height - 1);
  const top = base - total;
  return (
    <>
      <rect x={l} y={top} width={w} height={total} fill={body} />
      {Array.from({ length: height - 1 }, (_, k) => {
        const y = base - floor * (k + 1) + floor * 0.1;
        const h = floor * 0.46;
        return V === "B" ? (
          <rect
            // biome-ignore lint/suspicious/noArrayIndexKey: 試作
            key={k}
            x={l + 9}
            y={y}
            width={w - 18}
            height={h}
            fill={white}
            opacity={lit ? 1 : 0.3}
          />
        ) : (
          [0, 1, 2].map((c) => (
            <rect
              key={`${k}-${c}`}
              x={l + 9 + c * 14.5}
              y={y}
              width={9}
              height={h}
              fill={white}
              opacity={lit ? 1 : 0.3}
            />
          ))
        );
      })}
      {text(50, top + topFloor / 2, 37)}
    </>
  );
}

export function BuildingBlock(props: BuildingBlockProps) {
  return V === "now" ? <OldBuilding {...props} /> : <FlatBuilding {...props} />;
}

/**
 * 高さの数だけ窓の段があるビル。`LOT_UNITS` の座標の SVG の中に描く。
 * 重複の赤は屋上に、見えている印は窓とほかの屋上に出し、両方を同時に読めるようにする。
 */
function OldBuilding({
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
