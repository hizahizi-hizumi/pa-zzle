import {
  createRandom,
  fadeIntoEdges,
  grain,
  layeredNoise,
  mix,
  noise,
  type PaintSize,
  type Rgb,
  shadePixels,
  smoothstep,
  type TraySize,
  writeMix,
} from "@/games/pearl-loop/ui/trial/paint";

export const seabedEdgeColors = { top: "#0e4a63", bottom: "#04131f" };

const waterLight: Rgb = [22, 98, 122];
const waterDeep: Rgb = [4, 22, 38];
const sandDark: Rgb = [14, 54, 76];
const sandLight: Rgb = [96, 168, 172];

/** 水面のゆらぎが底に落とす、光の網の目。 */
function getCaustics(x: number, y: number, seed: number): number {
  const warpedX = x + layeredNoise(x * 0.9, y * 0.9, seed + 11, 2) * 1.5;
  const warpedY = y + layeredNoise(x * 0.9, y * 0.9, seed + 17, 2) * 1.5;
  const column = Math.floor(warpedX);
  const row = Math.floor(warpedY);
  let nearest = 9;
  let second = 9;
  for (let stepY = -1; stepY <= 1; stepY += 1) {
    for (let stepX = -1; stepX <= 1; stepX += 1) {
      const cellX = column + stepX;
      const cellY = row + stepY;
      const distance = Math.hypot(
        cellX + grain(cellX, cellY, seed) - warpedX,
        cellY + grain(cellX, cellY, seed + 1) - warpedY,
      );
      if (distance < nearest) {
        second = nearest;
        nearest = distance;
      } else if (distance < second) {
        second = distance;
      }
    }
  }
  return (1 - smoothstep(0, 0.3, second - nearest)) ** 2;
}

function paintWeed(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  height: number,
  lean: number,
  color: string,
): void {
  context.beginPath();
  const steps = 14;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  for (let step = 0; step <= steps; step += 1) {
    const ratio = step / steps;
    const sway =
      Math.sin(ratio * 5 + lean) * 9 * ratio + lean * 16 * ratio ** 2;
    const half =
      5.5 * (1 - ratio) ** 0.6 * (0.75 + 0.25 * Math.sin(step * 2.1));
    left.push([x + sway - half, y - height * ratio]);
    right.unshift([x + sway + half, y - height * ratio]);
  }
  for (const [index, point] of [...left, ...right].entries()) {
    if (index === 0) {
      context.moveTo(...point);
    } else {
      context.lineTo(...point);
    }
  }
  context.closePath();
  context.fillStyle = fadeIntoSand(context, y, color);
  context.fill();
}

/** 根元ほど砂に埋もれて見えなくなる塗り。 */
function fadeIntoSand(
  context: CanvasRenderingContext2D,
  y: number,
  color: string,
): CanvasGradient {
  const paint = context.createLinearGradient(0, y, 0, y - 30);
  paint.addColorStop(0, `${color}00`);
  paint.addColorStop(1, color);
  return paint;
}

function paintCoral(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  angle: number,
  color: string,
): void {
  if (length < 6) {
    return;
  }
  const endX = x + Math.cos(angle) * length;
  const endY = y + Math.sin(angle) * length;
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(endX, endY);
  context.strokeStyle = color;
  context.lineWidth = length * 0.24;
  context.lineCap = "round";
  context.stroke();
  paintCoral(context, endX, endY, length * 0.76, angle - 0.48, color);
  paintCoral(context, endX, endY, length * 0.7, angle + 0.42, color);
}

/** 真珠の出てきた、口を開けた貝。 */
function paintShell(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  context.save();
  context.translate(x, y);
  context.scale(size, size);
  context.rotate(-0.14);
  function traceFan(top: number) {
    context.beginPath();
    context.moveTo(-0.2, 0);
    context.bezierCurveTo(-1.25, -0.25, -1.05, top, 0, top);
    context.bezierCurveTo(1.05, top, 1.25, -0.25, 0.2, 0);
    context.closePath();
  }
  const inside = context.createRadialGradient(0, -0.2, 0.05, 0, -0.35, 1.1);
  inside.addColorStop(0, "#fff7ec");
  inside.addColorStop(0.5, "#b8d6dc");
  inside.addColorStop(1, "#4f8ea6");
  traceFan(-1.25);
  context.fillStyle = inside;
  context.fill();
  context.strokeStyle = "rgb(20 66 92 / 0.45)";
  context.lineWidth = 0.035;
  for (const spread of [-0.78, -0.48, -0.17, 0.17, 0.48, 0.78]) {
    context.beginPath();
    context.moveTo(spread * 0.18, -0.05);
    context.quadraticCurveTo(spread * 0.7, -0.5, spread, -1.02);
    context.stroke();
  }
  context.scale(1, -0.42);
  traceFan(-1.05);
  const lower = context.createLinearGradient(0, -1, 0, 0);
  lower.addColorStop(0, "#3a7690");
  lower.addColorStop(1, "#9fc6cf");
  context.fillStyle = lower;
  context.fill();
  context.restore();
}

export function paintSeabedGround(
  context: CanvasRenderingContext2D,
  size: PaintSize,
): void {
  const { width, height } = size;
  const moonX = width * 0.3;
  const floorTop = height - 128;
  shadePixels(context, size, 1, function shadeWater(x, y, out) {
    const depth = y / height;
    const angle = Math.atan2(x - moonX, y + height * 0.32);
    const beam =
      smoothstep(0.42, 0.85, layeredNoise(angle * 13 + 40, 2.5, 21, 2)) *
      (1 - smoothstep(0.1, 1.05, depth)) *
      smoothstep(0.02, 0.2, depth);
    const drift = (layeredNoise(x * 0.006, y * 0.01, 25, 3) - 0.5) * 0.24;
    writeMix(
      out,
      waterLight,
      waterDeep,
      Math.min(1, Math.max(0, depth ** 0.8 * 1.08 + drift - beam * 0.42)),
      1 + beam * 0.45,
    );
    const shore =
      floorTop + Math.sin(x * 0.012 + 0.6) * 12 + noise(x * 0.03, 1, 31) * 9;
    // 1画素で切り替えると稜線がぎざつくので、前後の画素で水と砂を混ぜる。
    const covered = smoothstep(-1.5, 1.5, y - shore);
    if (covered > 0) {
      const [red = 0, green = 0, blue = 0] = out;
      const near = Math.max(0, y - shore) / 120;
      const ripple =
        Math.sin(
          (y - shore) * (0.42 - near * 0.16) +
            noise(x * 0.03, y * 0.03, 33) * 7,
        ) * 0.1;
      const light =
        0.36 - near * 0.34 + ripple + (grain(x, y, 35) - 0.5) * 0.08;
      writeMix(out, sandDark, sandLight, Math.max(0, light), 0.72 - near * 0.2);
      out[0] = mix(red, out[0] ?? 0, covered);
      out[1] = mix(green, out[1] ?? 0, covered);
      out[2] = mix(blue, out[2] ?? 0, covered);
    }
  });
  const wide = width > 700;
  const base = height - 92;
  const weeds = wide
    ? [
        [70, 250, 0.7, "#0a4250"],
        [100, 330, 0.2, "#0d5058"],
        [138, 210, -0.3, "#0b4a50"],
        [width - 96, 300, -0.4, "#0b4a55"],
        [width - 62, 220, 0.3, "#0a4250"],
        [width - 134, 180, -0.8, "#0d5058"],
      ]
    : [
        [9, 330, 0.25, "#0a4250"],
        [22, 170, 0.5, "#0e565c"],
        [width - 8, 260, -0.3, "#0a4250"],
        [width - 24, 120, -0.5, "#0e565c"],
      ];
  for (const [x, tall, lean, color] of weeds) {
    paintWeed(
      context,
      Number(x),
      base + 26,
      Number(tall),
      Number(lean),
      String(color),
    );
  }
  paintCoral(
    context,
    wide ? 220 : 58,
    base + 22,
    wide ? 34 : 15,
    -Math.PI / 2 - 0.08,
    "#7a4a62",
  );
  // さんごの根元に寄った砂。
  const mound = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  mound.addColorStop(0, "rgb(17 50 63)");
  mound.addColorStop(0.55, "rgb(17 50 63 / 0.9)");
  mound.addColorStop(1, "rgb(17 50 63 / 0)");
  context.save();
  context.translate(wide ? 220 : 58, base + 24);
  context.scale(wide ? 26 : 13, wide ? 9 : 5);
  context.fillStyle = mound;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
  paintShell(
    context,
    wide ? width - 220 : width - 78,
    base + 16,
    wide ? 34 : 21,
  );
  const random = createRandom(4);
  context.lineWidth = 0.8;
  for (let index = 0; index < 9; index += 1) {
    const radius = 1.4 + random() * 2.6;
    context.beginPath();
    context.arc(
      (wide ? width - 214 : width - 70) + Math.sin(index * 1.4) * 7,
      base - 26 - index * (wide ? 34 : 9),
      radius,
      0,
      Math.PI * 2,
    );
    context.strokeStyle = `rgb(200 245 255 / ${mix(0.6, 0.2, index / 9)})`;
    context.stroke();
  }
  fadeIntoEdges(context, size, seabedEdgeColors);
}

function measureOutside(
  x: number,
  y: number,
  { width, height, bleed }: TraySize,
): number {
  const radius = 16;
  const dx = Math.abs(x - width / 2) - (width / 2 - bleed - radius);
  const dy = Math.abs(y - height / 2) - (height / 2 - bleed - radius);
  return (
    Math.hypot(Math.max(0, dx), Math.max(0, dy)) +
    Math.min(0, Math.max(dx, dy)) -
    radius
  );
}

export function paintSeabedTray(
  context: CanvasRenderingContext2D,
  size: TraySize,
): void {
  const { width, height, unit } = size;
  shadePixels(context, size, 2, function shadeSand(x, y, out) {
    const wobble = (layeredNoise(x * 0.045, y * 0.045, 41, 3) - 0.5) * 12;
    const outside = measureOutside(x, y, size) + wobble;
    const caustics = getCaustics(x / (unit * 1.7), y / (unit * 1.7), 43);
    const moon = 0.46 - Math.hypot(x / width - 0.3, (y / height) * 0.9) * 0.27;
    const dunes = (layeredNoise(x * 0.018, y * 0.03, 47, 3) - 0.5) * 0.2;
    const speck = (grain(x * 2, y * 2, 49) - 0.5) * 0.13;
    const slope = smoothstep(-22, 6, outside) * 0.2;
    writeMix(
      out,
      sandDark,
      sandLight,
      Math.min(1, Math.max(0, moon + dunes + speck - slope + caustics * 0.22)),
    );
    out[3] = 255 * (1 - smoothstep(-7, 13, outside));
  });
}

/** マスの区切りは、砂に残った細い畝。わずかにゆらいで、定規の線に見えない。 */
export function paintSeabedGrid(
  context: CanvasRenderingContext2D,
  { columns, rows, unit, left, top }: TraySize,
): void {
  function traceRidges(shift: number) {
    context.beginPath();
    for (let column = 1; column < columns; column += 1) {
      for (let y = 0; y <= rows * unit; y += 6) {
        const x =
          left + column * unit + (noise(column * 7, y * 0.05, 51) - 0.5) * 1.1;
        context[y === 0 ? "moveTo" : "lineTo"](x + shift, top + y + shift);
      }
    }
    for (let row = 1; row < rows; row += 1) {
      for (let x = 0; x <= columns * unit; x += 6) {
        const y = top + row * unit + (noise(x * 0.05, row * 7, 53) - 0.5) * 1.1;
        context[x === 0 ? "moveTo" : "lineTo"](left + x + shift, y + shift);
      }
    }
  }
  context.lineCap = "round";
  context.lineWidth = 2.6;
  traceRidges(0.8);
  context.strokeStyle = "rgb(4 30 48 / 0.26)";
  context.stroke();
  context.lineWidth = 1;
  traceRidges(-0.3);
  context.strokeStyle = "rgb(190 236 232 / 0.24)";
  context.stroke();
}
