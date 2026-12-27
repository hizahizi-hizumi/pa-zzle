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

const V: string = (globalThis as { __v?: { b?: string } }).__v?.b ?? "YA";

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
  if (V[0] === "Y") {
    const t = (height - 1) / Math.max(size - 1, 1);
    const kind = V[1];
    const shadow = "color-mix(in oklab, var(--play-line-color) 38%, transparent)";
    const faint = "color-mix(in oklab, var(--play-line-color) 20%, transparent)";
    const tone = light === "hidden" ? faint : shadow;
    const tallest = height === size;
    if (kind === "A" || kind === "B") {
      const [l, w] = [6, 52];
      const sweep = (u: number, r: number) => {
        const o = l + (w - u) / 2;
        return `M${o + u} ${o}l${r} ${r}v${u}h${-u}l${-r} ${-r}v${-u}z`;
      };
      const d = [
        sweep(w, height === 1 ? 6 : 7 + 9 * t),
        height > 1 ? sweep(30, tallest ? 41 : 15 + 34 * t) : "",
        tallest ? sweep(7, 62) : "",
      ].join("");
      return (
        <>
          <path d={d} fill={tone} />
          <rect x={l} y={l} width={w} height={w} fill={body} />
          {kind === "B" && height > 1 && (
            <rect x={l + 7} y={l + 7} width={w - 14} height={w - 14} fill="none" stroke={white} strokeWidth={1.6} opacity={0.4} />
          )}
          {text(l + w / 2, l + w / 2, kind === "B" ? 34 : 40)}
        </>
      );
    }
    const top = 59 - 53 * t;
    const rise = 59 - top;
    const roof = tallest ? top + rise * 0.3 : top;
    const [x0, x1, x2, x3] = kind === "C" ? [6, 16, 54, 64] : [6, 16, 52, 62];
    const mid = (x0 + x3) / 2;
    const d =
      height === 1
        ? `M${x0} 59H${x3}V100H${x0}Z`
        : `M${x0} 59H${x1}V${roof}${tallest ? `H${mid - 3.5}V${top}H${mid + 3.5}V${roof}` : ""}H${x2}V59H${x3}V100H${x0}Z`;
    const corners: [number, number][] = [[x3, 59]];
    if (height > 1) corners.push([x2, roof]);
    if (tallest) corners.push([mid + 3.5, top]);
    const cast =
      kind === "C"
        ? corners.map(([x, y]) => `M${x} ${y}L${x + (100 - y) / 3 + (x < x3 ? 5 : 0)} 100H${x}z`).join("")
        : corners
            .map(([x, y], k) => {
              const left = k === 0 ? x0 : k === 1 ? x1 : mid - 3.5;
              const h = 100 - y;
              const f = 0.5;
              const q = 0.42;
              return `M${left} 100L${left + h * f} ${100 - h * q}H${x + h * f}L${x} 100z`;
            })
            .join("");
    return (
      <>
        <path d={cast} fill={tone} />
        <path d={d} fill={body} />
        {text(mid, 79.5, 40)}
      </>
    );
  }
  if (V[0] === "X") {
    const t = (height - 1) / Math.max(size - 1, 1);
    const own = "var(--play-own-color)";
    const kind = V[1];
    if (kind === "T") {
      const reach = 6 + t * 34;
      const [l, o, w] = [7, 7, 53];
      return (
        <>
          <path d={`M${l + w} ${o}l${reach} ${reach}v${w}h${-w}l${-reach} ${-reach}z`} fill="var(--play-line-color)" opacity={light === "hidden" ? 0.18 : 0.36} />
          <rect x={l} y={o} width={w} height={w} fill={body} />
          {text(l + w / 2, o + w / 2, 41)}
        </>
      );
    }
    if (kind === "D") {
      const top = 59 - 53 * t;
      const rise = 59 - top;
      const d =
        height === 1
          ? "M14 59H86V100H14Z"
          : height === size
            ? `M14 59H26V${top + rise * 0.3}H46.5V${top}H53.5V${top + rise * 0.3}H74V59H86V100H14Z`
            : `M14 59H26V${top}H74V59H86V100H14Z`;
      return (
        <>
          <path d={d} fill={body} />
          {text(50, 79.5, 40)}
        </>
      );
    }
    if (kind === "E") {
      const top = height === 1 ? 59 : 46 - 39 * ((height - 2) / Math.max(size - 2, 1));
      const w = 72;
      return (
        <>
          <rect x={14} y={top} width={w} height={100 - top} fill={body} />
          {height > 1 &&
            [0, 1, 2, 3].map((c) => (
              <rect key={c} x={14 + 9 + c * 15.4} y={top + 6} width={7.8} height={61 - top - 6} fill={lit ? white : "rgb(0 0 0 / 0.26)"} />
            ))}
          {text(50, 79.5, 39)}
        </>
      );
    }
    if (kind === "F") {
      const top = 59 - 52 * t;
      const solid = lit || duplicated;
      return (
        <>
          <rect x={15} y={top} width={70} height={100 - top} fill={solid ? body : "none"} stroke={body} strokeWidth={3.4} />
          {text(50, 79.5, 40, solid ? white : body)}
        </>
      );
    }
    if (kind === "I") {
      const h = 34 + 54 * t;
      const [x0, x1, y1] = [30, 70, 95];
      const y0 = y1 - h;
      const m = (y0 + y1) / 2;
      const D: Record<number, string> = {
        1: `M40 ${y0}H52V${y1}`,
        2: `M${x0} ${y0}H${x1}V${m}H${x0}V${y1}H${x1}`,
        3: `M${x0} ${y0}H${x1}V${y1}H${x0}M${x0 + 8} ${m}H${x1}`,
        4: `M${x0} ${y0}V${m}H${x1}M${x1} ${y0}V${y1}`,
        5: `M${x1} ${y0}H${x0}V${m}H${x1}V${y1}H${x0}`,
        6: `M${x1} ${y0}H${x0}V${y1}H${x1}V${m}H${x0}`,
        7: `M${x0} ${y0}H${x1}V${y1}`,
      };
      return (
        <>
          {duplicated && <rect x={0} y={0} width={100} height={100} fill={body} />}
          <path d={D[height]} fill="none" stroke={duplicated ? white : body} strokeWidth={11} strokeLinecap="butt" strokeLinejoin="miter" />
        </>
      );
    }
    if (kind === "C") {
      const face = duplicated
        ? body
        : `color-mix(in oklab, var(--play-line-color) ${Math.round(t * 78)}%, color-mix(in oklab, ${own} 45%, var(--play-ground-color)))`;
      return (
        <>
          <rect x={3} y={3} width={94} height={94} fill={lit ? white : light === "hidden" ? "var(--play-wall)" : face} />
          {text(50, 50, 46, lit && !duplicated ? own : white)}
        </>
      );
    }
    if (kind === "S") {
      const step = 53 / Math.max(size - 1, 1);
      return (
        <>
          <rect x={12} y={61} width={76} height={39} fill={body} />
          {Array.from({ length: height - 1 }, (_, k) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 試作
            <rect key={k} x={12} y={61 - step * (k + 1)} width={76} height={step - 3} fill={body} />
          ))}
          {text(50, 80.5, 38)}
        </>
      );
    }
    const wall = 9 + 45 * t;
    const roof = 37;
    return (
      <>
        <rect x={14} y={100 - wall} width={72} height={wall} fill={body} />
        <rect x={14} y={100 - wall - roof} width={72} height={roof} fill={duplicated ? body : `color-mix(in oklab, ${own} ${light === "hidden" ? 34 : lit ? 0 : 20}%, white)`} />
        {duplicated && <rect x={14} y={100 - wall} width={72} height={1.6} fill={white} opacity={0.6} />}
        {text(50, 100 - wall - roof / 2, 38, duplicated ? white : light === "hidden" ? "var(--play-done)" : "var(--play-given)")}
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
