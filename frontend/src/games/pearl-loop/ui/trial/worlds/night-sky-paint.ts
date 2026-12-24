import {
  createRandom,
  fadeIntoEdges,
  layeredNoise,
  mix,
  noise,
  type PaintSize,
  type Rgb,
  shadePixels,
  smoothstep,
  type TraySize,
  traceGridLines,
  traceTray,
  writeMix,
} from "@/games/pearl-loop/ui/trial/paint";

export const nightSkyEdgeColors = { top: "#0b0c26", bottom: "#04040c" };

const zenith: Rgb = [10, 11, 36];
const middle: Rgb = [30, 26, 78];
const horizon: Rgb = [142, 88, 118];
const milky: Rgb = [150, 146, 206];

const starColors = ["#ffffff", "#dfe8ff", "#ffeed2", "#c9d6ff"];

function paintStar(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  opacity: number,
): void {
  context.globalAlpha = opacity;
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  if (radius > 1.15) {
    const glow = context.createRadialGradient(x, y, 0, x, y, radius * 4);
    glow.addColorStop(0, color);
    glow.addColorStop(0.35, `${color}40`);
    glow.addColorStop(1, `${color}00`);
    context.globalAlpha = opacity * 0.4;
    context.fillStyle = glow;
    context.fillRect(x - radius * 4, y - radius * 4, radius * 8, radius * 8);
  }
  context.globalAlpha = 1;
}

/** 尾根で望遠鏡をのぞく、星見の人。 */
function paintStargazer(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  context.save();
  context.translate(x, y);
  context.scale(size, size);
  context.fillStyle = "#070714";
  context.strokeStyle = "#070714";
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  context.arc(9, -23, 3.6, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.moveTo(7, -19);
  context.quadraticCurveTo(14, -18, 14, -9);
  context.lineTo(15, 3);
  context.lineTo(5, 3);
  context.lineTo(6, -10);
  context.closePath();
  context.fill();
  context.lineWidth = 2.6;
  context.beginPath();
  context.moveTo(9, -15);
  context.lineTo(1, -17);
  context.stroke();
  context.lineWidth = 4.6;
  context.beginPath();
  context.moveTo(3, -21);
  context.lineTo(-17, -32);
  context.stroke();
  context.lineWidth = 1.7;
  context.beginPath();
  context.moveTo(-6, -26);
  context.lineTo(-13, 3);
  context.moveTo(-6, -26);
  context.lineTo(-5, 3);
  context.moveTo(-6, -26);
  context.lineTo(2, 3);
  context.stroke();
  context.restore();
}

export function paintNightSkyGround(
  context: CanvasRenderingContext2D,
  size: PaintSize,
): void {
  const { width, height } = size;
  const wide = width > 700;
  const horizonY = height - 66;

  function getMilkyWay(x: number, y: number): number {
    // 右上から左下へ流れる天の川。
    const across =
      ((x - width * 0.52) * 0.72 + (y - height * 0.42) * 0.62) /
      Math.max(130, width * 0.17);
    const cloud = layeredNoise(x * 0.011, y * 0.011, 91, 5);
    const rift = smoothstep(
      0.42,
      0.62,
      layeredNoise(x * 0.017, y * 0.02, 97, 4),
    );
    return (
      Math.exp(-((across + (cloud - 0.5) * 1.2) ** 2)) *
      (0.25 + cloud * 0.9) *
      (1 - rift * 0.62 * Math.exp(-((across * 2.2) ** 2)))
    );
  }

  shadePixels(context, size, 1, function shadeSky(x, y, out) {
    const down = y / horizonY;
    writeMix(out, zenith, middle, smoothstep(0, 0.85, down));
    const dusk = smoothstep(0.66, 1.04, down) ** 1.6;
    const cloud = getMilkyWay(x, y);
    for (let channel = 0; channel < 3; channel += 1) {
      const sky = mix(out[channel] ?? 0, horizon[channel] ?? 0, dusk * 0.85);
      out[channel] = mix(sky, milky[channel] ?? 0, Math.min(0.62, cloud * 0.5));
    }
  });

  const random = createRandom(17);
  const count = (width * height) / 620;
  for (let index = 0; index < count; index += 1) {
    const x = random() * width;
    const y = random() * horizonY;
    const dense = getMilkyWay(x, y);
    const bright = random() ** 7;
    // 題名と時間のすぐそばの星は、文字の一部に見える。
    const nearTitle = Math.abs(x - width / 2) < 118 && y < 112;
    if (random() < 0.42 + dense * 0.7 && !nearTitle) {
      paintStar(
        context,
        x,
        y,
        0.35 + bright * 1.35,
        starColors[Math.floor(random() * starColors.length)] ?? "#ffffff",
        mix(0.35, 1, bright) * (1 - smoothstep(0.75, 1, y / horizonY) * 0.7),
      );
    }
  }

  function traceRidge(base: number, rise: number, seed: number) {
    context.beginPath();
    context.moveTo(-4, height + 4);
    for (let x = -4; x <= width + 4; x += 3) {
      context.lineTo(
        x,
        base -
          layeredNoise(x * 0.008 + seed, seed, seed, 4) * rise -
          noise(x * 0.35, seed, seed) * 1.6,
      );
    }
    context.lineTo(width + 4, height + 4);
    context.closePath();
  }
  traceRidge(horizonY + 26, 62, 101);
  context.fillStyle = "#2a2148";
  context.fill();
  traceRidge(horizonY + 38, 44, 107);
  context.fillStyle = "#0e0c22";
  context.fill();
  const gazerX = wide ? width / 2 + 390 : width - 52;
  const gazerSize = wide ? 1.7 : 0.82;
  // 狭い画面では、切り替えの文字に重ならないよう、尾根の上に立たせる。
  const gazerY = wide ? horizonY + 22 : horizonY - 16;
  context.beginPath();
  context.ellipse(gazerX, gazerY + 34, wide ? 126 : 104, 36, 0, 0, Math.PI * 2);
  context.fillStyle = "#070714";
  context.fill();
  paintStargazer(context, gazerX, gazerY - 3, gazerSize);
  fadeIntoEdges(context, size, nightSkyEdgeColors);
}

export function paintNothing(): void {}

/** 天球図の硝子板。完成すると消えて、夜空だけが残る。 */
export function paintStarChart(
  context: CanvasRenderingContext2D,
  size: TraySize,
): void {
  const { columns, rows, unit, left, top, width, height } = size;
  traceTray(context, size, 5, 7);
  const glass = context.createLinearGradient(0, 0, width, height);
  glass.addColorStop(0, "rgb(26 32 84 / 0.86)");
  glass.addColorStop(0.5, "rgb(12 15 48 / 0.9)");
  glass.addColorStop(1, "rgb(9 10 34 / 0.92)");
  context.fillStyle = glass;
  context.fill();
  context.strokeStyle = "rgb(226 204 146 / 0.85)";
  context.lineWidth = 1.2;
  context.stroke();
  traceTray(context, size, 1.6, 4);
  context.strokeStyle = "rgb(226 204 146 / 0.4)";
  context.lineWidth = 0.7;
  context.stroke();

  traceGridLines(context, size);
  context.strokeStyle = "rgb(150 172 240 / 0.3)";
  context.lineWidth = 0.9;
  context.stroke();

  context.beginPath();
  for (let column = 0; column <= columns * 4; column += 1) {
    const x = left + (column * unit) / 4;
    const reach = column % 4 === 0 ? 3.4 : 2;
    context.moveTo(x, top - 4.6);
    context.lineTo(x, top - 4.6 + reach);
    context.moveTo(x, top + rows * unit + 4.6);
    context.lineTo(x, top + rows * unit + 4.6 - reach);
  }
  for (let row = 0; row <= rows * 4; row += 1) {
    const y = top + (row * unit) / 4;
    const reach = row % 4 === 0 ? 3.4 : 2;
    context.moveTo(left - 4.6, y);
    context.lineTo(left - 4.6 + reach, y);
    context.moveTo(left + columns * unit + 4.6, y);
    context.lineTo(left + columns * unit + 4.6 - reach, y);
  }
  context.strokeStyle = "rgb(226 204 146 / 0.7)";
  context.lineWidth = 0.7;
  context.stroke();
}
