import {
  fadeIntoEdges,
  grain,
  layeredNoise,
  noise,
  type PaintSize,
  type Rgb,
  shadePixels,
  smoothstep,
  type TraySize,
  traceTray,
  writeMix,
} from "@/games/pearl-loop/ui/trial/paint";

export const atelierEdgeColors = { top: "#1d120c", bottom: "#150d09" };

const woodDark: Rgb = [24, 14, 9];
const woodLight: Rgb = [92, 56, 33];
const velvetDark: Rgb = [9, 12, 34];
const velvetLight: Rgb = [66, 78, 134];

/** 灯りの芯。画面の幅と高さに対する割合。 */
const LAMP = { x: 0.24, y: 0.16 };

function paintNeedle(
  context: CanvasRenderingContext2D,
  { width, height }: PaintSize,
): void {
  // 針と糸は、待ったのボタンと盤の間の、台の外に寝かせる。
  const wide = width > 700;
  const originX = wide ? width / 2 + 500 : width * 0.63;
  const originY = wide ? height * 0.62 : height - 112;
  context.save();
  context.translate(originX, originY);
  context.lineCap = "round";
  function traceSilk() {
    context.beginPath();
    context.moveTo(2, 1);
    context.bezierCurveTo(-34, 14, -62, -14, -92, 0);
    context.bezierCurveTo(-128, 16, -112, 40, -84, 30);
    context.bezierCurveTo(-56, 18, -98, -8, -134, 10);
    context.bezierCurveTo(-170, 28, -196, 14, -236, 22);
  }
  context.shadowColor = "rgb(0 0 0 / 0.6)";
  context.shadowBlur = 4;
  context.shadowOffsetX = 2;
  context.shadowOffsetY = 3;
  traceSilk();
  context.strokeStyle = "#c9b48a";
  context.lineWidth = 2;
  context.stroke();
  const steel = context.createLinearGradient(0, -1.5, 2, 2);
  steel.addColorStop(0, "#ffffff");
  steel.addColorStop(0.5, "#b9bdc6");
  steel.addColorStop(1, "#5c616c");
  context.rotate(-0.2);
  context.beginPath();
  context.moveTo(-3, 0);
  context.quadraticCurveTo(0, -2.4, 14, -1.7);
  context.lineTo(86, 0);
  context.lineTo(14, 1.7);
  context.quadraticCurveTo(0, 2.4, -3, 0);
  context.fillStyle = steel;
  context.fill();
  context.shadowColor = "transparent";
  context.beginPath();
  context.ellipse(4, 0, 4, 0.8, 0, 0, Math.PI * 2);
  context.fillStyle = "#2a1a10";
  context.fill();
  context.restore();
}

export function paintAtelierGround(
  context: CanvasRenderingContext2D,
  size: PaintSize,
): void {
  const { width, height } = size;
  const reach = Math.max(height * 0.85, width * 0.6);
  shadePixels(context, size, 1, function shadeWood(x, y, out) {
    const warp = layeredNoise(x * 0.0035, y * 0.012, 3, 3);
    const ring = Math.sin((y * 0.055 + warp * 9) * Math.PI);
    const fiber = layeredNoise(x * 0.012, y * 0.9, 9, 2);
    const board = (y % 210) / 210;
    const joint = 1 - smoothstep(0, 0.012, board) + smoothstep(0.994, 1, board);
    const away =
      Math.hypot(x - width * LAMP.x, (y - height * LAMP.y) * 0.9) / reach;
    const lamp = 0.34 + 0.95 * (1 - smoothstep(0.05, 0.95, away));
    const tint = 0.28 + ring * 0.13 + (fiber - 0.5) * 0.62;
    writeMix(
      out,
      woodDark,
      woodLight,
      Math.min(1, Math.max(0, tint)),
      lamp * (1 - joint * 0.55),
    );
  });
  const glow = context.createRadialGradient(
    width * LAMP.x,
    height * LAMP.y,
    0,
    width * LAMP.x,
    height * LAMP.y,
    reach * 0.7,
  );
  glow.addColorStop(0, "rgb(255 176 92 / 0.22)");
  glow.addColorStop(1, "rgb(255 176 92 / 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  paintNeedle(context, size);
  fadeIntoEdges(context, size, atelierEdgeColors);
}

/** 盆のふちの厚み（px）。 */
const RIM = 7;

export function paintAtelierTray(
  context: CanvasRenderingContext2D,
  size: TraySize,
): void {
  const { width, height } = size;
  context.save();
  context.shadowColor = "rgb(0 0 0 / 0.72)";
  context.shadowBlur = 22;
  context.shadowOffsetX = 7;
  context.shadowOffsetY = 11;
  traceTray(context, size, RIM, 13);
  context.fillStyle = "#3a2113";
  context.fill();
  context.restore();

  const rim = context.createLinearGradient(0, 0, width, height);
  rim.addColorStop(0, "#b27a46");
  rim.addColorStop(0.35, "#6b4023");
  rim.addColorStop(1, "#2c180c");
  traceTray(context, size, RIM, 13);
  context.fillStyle = rim;
  context.fill();
  traceTray(context, size, RIM - 0.75, 12.4);
  context.strokeStyle = "rgb(255 214 160 / 0.35)";
  context.lineWidth = 1;
  context.stroke();
  const brass = context.createLinearGradient(0, 0, width, height);
  brass.addColorStop(0, "#5f4016");
  brass.addColorStop(0.5, "#c99a4a");
  brass.addColorStop(1, "#ffe2a0");
  traceTray(context, size, 1.4, 6);
  context.fillStyle = brass;
  context.fill();
}

/** ビロードを、マスごとに軽く綿を入れて押さえた姿。光は左上から当たる。 */
export function paintAtelierGrid(
  context: CanvasRenderingContext2D,
  size: TraySize,
): void {
  paintVelvet(context, size, true);
}

export function paintVelvet(
  context: CanvasRenderingContext2D,
  size: TraySize,
  padded: boolean,
): void {
  const { width, height, unit, left, top, bleed } = size;
  context.save();
  traceTray(context, size, 0, 5);
  context.clip();
  shadePixels(context, size, 2, function shadeVelvet(x, y, out) {
    const across = (x - bleed) / (width - bleed * 2);
    const down = (y - bleed) / (height - bleed * 2);
    const nap =
      (grain(x * 2, y * 2, 5) - 0.5) * 0.12 +
      (noise(x * 0.55, y * 0.34, 6) - 0.5) * 0.12;
    const brushed = (layeredNoise(x * 0.013, y * 0.02, 8, 2) - 0.5) * 0.24;
    const lamp = 0.5 - Math.hypot(across - 0.12, down - 0.06) * 0.27;
    const walls =
      Math.exp(-(x - bleed) / 7) * 0.3 + Math.exp(-(y - bleed) / 8) * 0.34;
    let pad = 0;
    if (padded) {
      const column = (x - left) / unit;
      const row = (y - top) / unit;
      const alongX = column - Math.floor(column) - 0.5;
      const alongY = row - Math.floor(row) - 0.5;
      // 縫い目へ落ち込む所だけ、面が傾く。
      const slopeX =
        Math.sign(alongX) * smoothstep(0.24, 0.5, Math.abs(alongX));
      const slopeY =
        Math.sign(alongY) * smoothstep(0.24, 0.5, Math.abs(alongY));
      const seam =
        Math.exp(-(((0.5 - Math.abs(alongX)) * unit) ** 2) / 1.1) +
        Math.exp(-(((0.5 - Math.abs(alongY)) * unit) ** 2) / 1.1);
      pad = -(slopeX * 0.09 + slopeY * 0.13) - Math.min(1, seam) * 0.2;
    }
    writeMix(
      out,
      velvetDark,
      velvetLight,
      Math.min(1, Math.max(0, lamp + nap + brushed + pad - walls)),
    );
  });
  context.restore();
}

export function paintAtelierLinedTray(
  context: CanvasRenderingContext2D,
  size: TraySize,
): void {
  paintAtelierTray(context, size);
  paintVelvet(context, size, false);
}
