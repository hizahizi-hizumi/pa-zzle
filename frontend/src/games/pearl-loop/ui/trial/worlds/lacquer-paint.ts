import {
  createRandom,
  fadeIntoEdges,
  grain,
  layeredNoise,
  mix,
  type PaintSize,
  type Rgb,
  shadePixels,
  smoothstep,
  type TraySize,
  traceGridLines,
  traceTray,
  writeMix,
} from "@/games/pearl-loop/ui/trial/paint";

export const lacquerEdgeColors = { top: "#2b2616", bottom: "#17130b" };

const rushDark: Rgb = [44, 42, 24];
const rushLight: Rgb = [146, 138, 86];

/** 障子の桟を抜けて、左上から斜めに差す光。桟の影で 0、光の芯で 1。 */
function getShojiLight(x: number, y: number, pane: number): number {
  const across = (x + y * 0.42) / pane;
  const down = (y - x * 0.16) / (pane * 1.35);
  const alongX = Math.abs(across - Math.floor(across) - 0.5);
  const alongY = Math.abs(down - Math.floor(down) - 0.5);
  return (
    (1 - smoothstep(0.42, 0.485, alongX)) *
    (1 - smoothstep(0.43, 0.485, alongY))
  );
}

/** 畳のへり。藍の布に、金茶の菱を並べる。 */
function paintMatEdge(
  context: CanvasRenderingContext2D,
  size: PaintSize,
  y: number,
  thickness: number,
): void {
  const { width } = size;
  context.fillStyle = "#191a2b";
  context.fillRect(0, y, width, thickness);
  context.fillStyle = "rgb(0 0 0 / 0.5)";
  context.fillRect(0, y + thickness, width, 2.5);
  context.fillStyle = "rgb(214 188 122 / 0.32)";
  context.fillRect(0, y, width, 0.8);
  const step = 16;
  const half = thickness * 0.24;
  context.strokeStyle = "rgb(206 170 92 / 0.5)";
  context.lineWidth = 1;
  context.beginPath();
  for (let x = step / 2; x < width; x += step) {
    const center = y + thickness / 2;
    context.moveTo(x - half, center);
    context.lineTo(x, center - half);
    context.lineTo(x + half, center);
    context.lineTo(x, center + half);
    context.closePath();
  }
  context.stroke();
}

function paintBrush(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  angle: number,
): void {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.shadowColor = "rgb(0 0 0 / 0.65)";
  context.shadowBlur = 5;
  context.shadowOffsetX = 3;
  context.shadowOffsetY = 5;
  const bamboo = context.createLinearGradient(0, -4, 0, 4);
  bamboo.addColorStop(0, "#e8c98a");
  bamboo.addColorStop(0.45, "#b98a48");
  bamboo.addColorStop(1, "#5f3f1a");
  context.fillStyle = bamboo;
  context.beginPath();
  context.roundRect(26, -3.4, length - 26, 6.8, 2.4);
  context.fill();
  context.shadowColor = "transparent";
  context.fillStyle = "#1c120b";
  context.fillRect(24, -3.8, 7, 7.6);
  const hair = context.createLinearGradient(0, 0, 25, 0);
  hair.addColorStop(0, "#ffe08a");
  hair.addColorStop(0.42, "#c98f2c");
  hair.addColorStop(0.7, "#3a2412");
  context.fillStyle = hair;
  context.beginPath();
  context.moveTo(0, 0);
  context.quadraticCurveTo(12, -4.4, 25, -3.2);
  context.lineTo(25, 3.2);
  context.quadraticCurveTo(12, 4.4, 0, 0);
  context.fill();
  context.restore();
}

/** 蒔く金粉を盛った、朱塗りの小皿。 */
function paintGoldDish(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
): void {
  context.save();
  context.shadowColor = "rgb(0 0 0 / 0.7)";
  context.shadowBlur = 12;
  context.shadowOffsetX = 5;
  context.shadowOffsetY = 7;
  context.fillStyle = "#1a0f0a";
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.restore();
  const bowl = context.createLinearGradient(
    x - radius,
    y - radius,
    x + radius,
    y + radius,
  );
  bowl.addColorStop(0, "#4e1512");
  bowl.addColorStop(1, "#a2362a");
  context.fillStyle = bowl;
  context.beginPath();
  context.arc(x, y, radius * 0.92, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#d8ac4e";
  context.lineWidth = Math.max(0.8, radius * 0.045);
  context.stroke();
  const random = createRandom(23);
  for (let index = 0; index < 900; index += 1) {
    const angle = random() * Math.PI * 2;
    const reach = random() ** 0.72 * radius * 0.6;
    const px = x + Math.cos(angle) * reach;
    const py = y + Math.sin(angle) * reach;
    const lit = 0.5 - (px - x + py - y) / (radius * 2.2) + random() * 0.4;
    context.fillStyle =
      lit > 0.75 ? "#fff0b4" : lit > 0.4 ? "#e2ab3e" : "#94651a";
    context.fillRect(px, py, 1.2, 1.2);
  }
}

export function paintLacquerGround(
  context: CanvasRenderingContext2D,
  size: PaintSize,
): void {
  const { width, height } = size;
  const wide = width > 700;
  shadePixels(context, size, 2, function shadeTatami(x, y, out) {
    // い草は横に通り、縦の糸で押さえた所だけが細くくぼむ。
    const strand = y / 2.4;
    const row = Math.floor(strand);
    const round = Math.sin((strand - row) * Math.PI);
    const warp = Math.abs(((x / 11) % 1) - 0.5) * 2;
    const fiber = layeredNoise(x * 0.022, row * 5.3, 111, 3) - 0.5;
    const tone = layeredNoise(x * 0.003, y * 0.016, 113, 2) - 0.5;
    const weave =
      0.36 +
      round * 0.2 -
      smoothstep(0.7, 1, warp) * 0.085 +
      fiber * 0.42 +
      tone * 0.14 +
      (grain(x * 2, y * 2, 115) - 0.5) * 0.06;
    const reach =
      1 -
      smoothstep(
        0.25,
        1.05,
        Math.hypot((x / width) * 0.8, (y / height) * (wide ? 0.75 : 1)),
      );
    const sun = getShojiLight(x, y - 70, wide ? 116 : 92) * reach;
    writeMix(
      out,
      rushDark,
      rushLight,
      Math.min(1, Math.max(0, weave)),
      0.52 + sun * 0.78,
    );
    out[0] = (out[0] ?? 0) * (1 + sun * 0.12);
    out[2] = (out[2] ?? 0) * (1 - sun * 0.12);
  });
  paintMatEdge(context, size, height - (wide ? 84 : 76), wide ? 34 : 30);
  if (wide) {
    paintBrush(context, width / 2 + 296, height * 0.64, 190, 0.34);
    paintGoldDish(context, width / 2 + 372, height * 0.4, 44);
  } else {
    paintBrush(context, 34, height - 116, 150, 0.08);
    paintGoldDish(context, width - 56, height - 104, 19);
  }
  fadeIntoEdges(context, size, lacquerEdgeColors);
}

/** 小箱のふたの、面取りした縁の厚み（px）。 */
const RIM = 7;

export function paintLacquerTray(
  context: CanvasRenderingContext2D,
  size: TraySize,
): void {
  const { width, height, bleed } = size;
  context.save();
  context.shadowColor = "rgb(0 0 0 / 0.8)";
  context.shadowBlur = 24;
  context.shadowOffsetX = 8;
  context.shadowOffsetY = 12;
  traceTray(context, size, RIM, 14);
  context.fillStyle = "#050303";
  context.fill();
  context.restore();
  const edge = context.createLinearGradient(0, 0, width, height);
  edge.addColorStop(0, "#8d8076");
  edge.addColorStop(0.16, "#2f2724");
  edge.addColorStop(0.6, "#0c0808");
  edge.addColorStop(1, "#1f1713");
  traceTray(context, size, RIM, 14);
  context.fillStyle = edge;
  context.fill();

  context.save();
  traceTray(context, size, 3, 9);
  context.clip();
  shadePixels(context, size, 1, function shadeLacquer(x, y, out) {
    // 漆の面に、障子の明かりがうっすら映り込む。
    const away = Math.hypot(x / width, (y / height) * 1.1);
    const shoji =
      getShojiLight(x - 26, y - 20, 74) * (1 - smoothstep(0.1, 0.86, away));
    const depth = 1 - smoothstep(0, 1.3, away);
    out[0] = 13 + depth * 14 + shoji * 25;
    out[1] = 9 + depth * 9 + shoji * 20;
    out[2] = 10 + depth * 9 + shoji * 17;
    out[3] = 255;
  });
  const random = createRandom(31);
  const inner = {
    width: width - bleed * 2,
    height: height - bleed * 2,
  };
  // 梨地。金粉を、ふちほど濃く蒔いてぼかす。
  for (let index = 0; index < 2_600; index += 1) {
    const x = bleed + random() * inner.width;
    const y = bleed + random() * inner.height;
    const toEdge = Math.min(
      x - bleed,
      y - bleed,
      width - bleed - x,
      height - bleed - y,
    );
    if (random() > Math.exp(-toEdge / 9)) {
      continue;
    }
    context.globalAlpha = mix(0.35, 0.95, random());
    context.fillStyle = random() < 0.3 ? "#fff0b8" : "#cf9a37";
    const radius = 0.35 + random() * 0.6;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
  context.restore();

  const gold = context.createLinearGradient(0, 0, width, height);
  gold.addColorStop(0, "#fff0b8");
  gold.addColorStop(0.3, "#c8902f");
  gold.addColorStop(0.55, "#f0cb71");
  gold.addColorStop(0.8, "#8a5c17");
  gold.addColorStop(1, "#e0b04c");
  traceTray(context, size, 3, 9);
  context.strokeStyle = gold;
  context.lineWidth = 1.8;
  context.stroke();
}

/** マスの区切りは、沈金の細い線。 */
export function paintLacquerGrid(
  context: CanvasRenderingContext2D,
  size: TraySize,
): void {
  traceGridLines(context, size);
  context.strokeStyle = "rgb(214 164 70 / 0.42)";
  context.lineWidth = 0.9;
  context.stroke();
}
