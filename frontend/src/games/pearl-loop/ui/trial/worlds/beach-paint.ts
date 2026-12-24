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
  traceGridLines,
  writeMix,
} from "@/games/pearl-loop/ui/trial/paint";

export const beachEdgeColors = { top: "#ecd9b4", bottom: "#4fa9b8" };

const sandShade: Rgb = [176, 138, 92];
const sandLit: Rgb = [255, 238, 204];
const dampShade: Rgb = [134, 98, 62];
const dampLit: Rgb = [240, 209, 160];
const shallow: Rgb = [170, 226, 220];
const deep: Rgb = [62, 160, 178];

/** 朝の低い日は左上から差す。右下へ向かって高くなる面ほど明るい。 */
function getSlopeLight(
  getHeight: (x: number, y: number) => number,
  x: number,
  y: number,
): number {
  return getHeight(x + 1, y + 1.2) - getHeight(x - 1, y - 1.2);
}

function getWindRipple(x: number, y: number): number {
  const bend = layeredNoise(x * 0.006, y * 0.009, 61, 2) * 9;
  const strength = smoothstep(0.35, 0.7, noise(x * 0.005, y * 0.007, 63));
  return (
    Math.sin(y * 0.24 + x * 0.05 + bend) * 0.9 * strength +
    layeredNoise(x * 0.05, y * 0.05, 65, 3) * 2.6
  );
}

function paintStarfish(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  context.save();
  context.translate(x, y);
  context.rotate(0.35);
  context.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const reach = point % 2 === 0 ? size : size * 0.42;
    const angle = (point / 10) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(angle) * reach;
    const py = Math.sin(angle) * reach;
    if (point === 0) {
      context.moveTo(px, py);
    } else {
      context.lineTo(px, py);
    }
  }
  context.closePath();
  context.lineJoin = "round";
  context.lineWidth = size * 0.3;
  context.save();
  context.shadowColor = "rgb(96 62 28 / 0.6)";
  context.shadowBlur = 4;
  context.shadowOffsetX = 5;
  context.shadowOffsetY = 5;
  context.strokeStyle = "#d9824f";
  context.stroke();
  context.restore();
  const body = context.createLinearGradient(-size, -size, size, size);
  body.addColorStop(0, "#f6b27c");
  body.addColorStop(1, "#c96c3d");
  context.fillStyle = body;
  context.strokeStyle = body;
  context.stroke();
  context.fill();
  context.fillStyle = "rgb(255 236 206 / 0.8)";
  for (let arm = 0; arm < 5; arm += 1) {
    const angle = (arm / 5) * Math.PI * 2 - Math.PI / 2;
    for (let dot = 1; dot <= 4; dot += 1) {
      context.beginPath();
      context.arc(
        Math.cos(angle) * size * 0.24 * dot,
        Math.sin(angle) * size * 0.24 * dot,
        size * 0.05,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  }
  context.restore();
}

function paintScallop(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
): void {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.beginPath();
  context.moveTo(-size * 0.22, size * 0.5);
  context.bezierCurveTo(-size, size * 0.2, -size, -size * 0.7, 0, -size * 0.8);
  context.bezierCurveTo(
    size,
    -size * 0.7,
    size,
    size * 0.2,
    size * 0.22,
    size * 0.5,
  );
  context.closePath();
  const shell = context.createRadialGradient(
    0,
    size * 0.5,
    0,
    0,
    0,
    size * 1.1,
  );
  shell.addColorStop(0, "#f0a894");
  shell.addColorStop(0.6, "#fbdccb");
  shell.addColorStop(1, "#fff6ec");
  context.save();
  context.shadowColor = "rgb(96 62 28 / 0.6)";
  context.shadowBlur = 4;
  context.shadowOffsetX = 4;
  context.shadowOffsetY = 4;
  context.fillStyle = shell;
  context.fill();
  context.restore();
  context.strokeStyle = "rgb(196 116 92 / 0.55)";
  context.lineWidth = size * 0.05;
  for (const spread of [-0.6, -0.36, -0.12, 0.12, 0.36, 0.6]) {
    context.beginPath();
    context.moveTo(spread * size * 0.3, size * 0.42);
    context.quadraticCurveTo(
      spread * size * 0.9,
      -size * 0.1,
      spread * size * 1.05,
      -size * (0.74 - Math.abs(spread) * 0.42),
    );
    context.stroke();
  }
  context.restore();
}

/** 輪を描きに歩いてきた、子どもの足あと。 */
function paintFootprint(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  side: 1 | -1,
): void {
  for (const [shift, color] of [
    [1.6, "rgb(255 244 218 / 0.75)"],
    [0, "rgb(134 96 56 / 0.62)"],
  ] as const) {
    context.save();
    context.translate(x + shift, y + shift);
    context.rotate(angle);
    context.scale(side, 1);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(0, 9, 5, 6.5, 0, 0, Math.PI * 2);
    context.ellipse(1, -4, 6.6, 8.5, 0.1, 0, Math.PI * 2);
    context.fill();
    for (const [toeX, toeY, toe] of [
      [-4.4, -15, 2.7],
      [0.4, -16.6, 2.1],
      [4, -15.4, 1.8],
      [6.8, -12.8, 1.6],
      [8.8, -9.6, 1.4],
    ] as const) {
      context.beginPath();
      context.arc(toeX, toeY, toe, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }
}

/** ひとでと貝を、台のふちにも波にも掛けずに置くのに要る高さ。 */
const SHORE_PROPS_HEIGHT = 34;

/** いちばん縦長の 6×8 の盤で見積もった、台の下から待ったのボタンの段までの空き。 */
function measureRoomBelowTray({ width, height }: PaintSize): number {
  const mainHeight = height - 224;
  return (mainHeight - (width - 32) / 0.75) / 2;
}

export function paintBeachGround(
  context: CanvasRenderingContext2D,
  size: PaintSize,
): void {
  const { width, height } = size;
  const wide = width > 700;
  const shoreline = height - 104;

  function getShore(x: number): number {
    return (
      shoreline +
      Math.sin(x * 0.014 + 0.8) * 7 +
      Math.sin(x * 0.041) * 3.2 +
      (noise(x * 0.06, 3, 71) - 0.5) * 7
    );
  }

  shadePixels(context, size, 2, function shadeShore(x, y, out) {
    const shore = getShore(x);
    const speck = grain(x * 2, y * 2, 73);
    if (y < shore) {
      const slope = getSlopeLight(getWindRipple, x, y);
      const wet = smoothstep(
        26,
        8,
        shore - y + (noise(x * 0.05, y * 0.05, 75) - 0.5) * 8,
      );
      const light =
        0.74 - (y / height) * 0.1 + slope * 0.24 + (speck - 0.5) * 0.17;
      writeMix(
        out,
        sandShade,
        sandLit,
        Math.min(1, Math.max(0, light)),
        1 - wet * 0.24,
      );
      return;
    }
    const depth = (y - shore) / 104;
    const ripple =
      Math.sin(y * 0.36 + layeredNoise(x * 0.02, y * 0.05, 77, 2) * 11) * 0.09;
    writeMix(
      out,
      shallow,
      deep,
      Math.min(1, Math.max(0, depth * 1.25 + ripple)),
    );
  });

  // 波の先の泡。
  const random = createRandom(9);
  function traceShore(shift: number) {
    context.beginPath();
    for (let x = -4; x <= width + 4; x += 4) {
      context[x === -4 ? "moveTo" : "lineTo"](
        x,
        getShore(x) + shift + (noise(x * 0.05, shift, 79) - 0.5) * shift * 0.5,
      );
    }
  }
  traceShore(-1);
  context.strokeStyle = "rgb(112 76 42 / 0.35)";
  context.lineWidth = 3;
  context.stroke();
  traceShore(1.5);
  context.strokeStyle = "rgb(255 255 255 / 0.96)";
  context.lineWidth = 5;
  context.stroke();
  traceShore(13);
  context.strokeStyle = "rgb(255 255 255 / 0.5)";
  context.lineWidth = 2.4;
  context.stroke();
  for (let index = 0; index < width * 0.7; index += 1) {
    const x = random() * width;
    const away = random() ** 2.2 * 34;
    context.beginPath();
    context.arc(
      x,
      getShore(x) + 2 + away,
      mix(2.3, 0.7, away / 34),
      0,
      Math.PI * 2,
    );
    context.fillStyle = `rgb(255 255 255 / ${mix(0.92, 0.3, away / 34)})`;
    context.fill();
  }

  if (wide) {
    paintStarfish(context, width / 2 - 420, height * 0.7, 30);
    paintScallop(context, width / 2 + 316, height * 0.72, 22, 0.5);
    paintScallop(context, width / 2 + 362, height * 0.77, 14, -0.4);
    for (let step = 0; step < 6; step += 1) {
      const side = step % 2 === 0 ? 1 : -1;
      paintFootprint(
        context,
        width - 60 - step * 54 + side * 6,
        170 + step * 34 + side * 13,
        -Math.PI * 0.68,
        side,
      );
    }
  } else if (measureRoomBelowTray(size) > SHORE_PROPS_HEIGHT) {
    paintStarfish(context, 34, shoreline - 22, 11);
    paintScallop(context, width - 40, shoreline - 22, 12, 0.35);
  }
  fadeIntoEdges(context, size, beachEdgeColors);
}

export function paintBeachTray(
  context: CanvasRenderingContext2D,
  size: TraySize,
): void {
  const { width, height, bleed } = size;
  const radius = 9;

  function measureOutside(x: number, y: number): number {
    const dx = Math.abs(x - width / 2) - (width / 2 - bleed - radius);
    const dy = Math.abs(y - height / 2) - (height / 2 - bleed - radius);
    return (
      Math.hypot(Math.max(0, dx), Math.max(0, dy)) +
      Math.min(0, Math.max(dx, dy)) -
      radius
    );
  }

  function getHeight(x: number, y: number): number {
    const outside =
      measureOutside(x, y) +
      (layeredNoise(x * 0.07, y * 0.07, 81, 2) - 0.5) * 3;
    return (
      Math.exp(-((outside - 5) ** 2) / 11) * 4.4 +
      smoothstep(-2, 3, outside) * 1.4 +
      layeredNoise(x * 0.09, y * 0.09, 83, 2) * 0.9
    );
  }

  shadePixels(context, size, 2, function shadeDampSand(x, y, out) {
    const outside = measureOutside(x, y);
    const slope = getSlopeLight(getHeight, x, y);
    const speck = grain(x * 2, y * 2, 85);
    const patch = (layeredNoise(x * 0.012, y * 0.012, 87, 3) - 0.5) * 0.22;
    const light = 0.63 + patch + slope * 0.2 + (speck - 0.5) * 0.16;
    writeMix(out, dampShade, dampLit, Math.min(1, Math.max(0, light)));
    out[3] = 255 * (1 - smoothstep(5, 12, outside));
  });
}

/** マスの区切りは、砂に細い棒で引いた筋。 */
export function paintBeachGrid(
  context: CanvasRenderingContext2D,
  size: TraySize,
): void {
  context.save();
  context.translate(0.9, 0.9);
  traceGridLines(context, size);
  context.strokeStyle = "rgb(255 240 208 / 0.6)";
  context.lineWidth = 1.2;
  context.stroke();
  context.restore();
  traceGridLines(context, size);
  context.strokeStyle = "rgb(112 76 40 / 0.42)";
  context.lineWidth = 1.2;
  context.stroke();
}

/** 盤に寄せてくる波。先の形は画面の幅いっぱいで1続きにし、繰り返しの継ぎ目を作らない。 */
export function paintBeachWave(
  context: CanvasRenderingContext2D,
  { width, height }: PaintSize,
): void {
  function getCrest(x: number): number {
    return (
      26 +
      Math.sin(x * 0.017 + 1.2) * 8 +
      Math.sin(x * 0.046) * 3 +
      (noise(x * 0.05, 5, 131) - 0.5) * 9
    );
  }

  function traceCrest(shift: number) {
    context.beginPath();
    for (let x = -4; x <= width + 4; x += 3) {
      context[x === -4 ? "moveTo" : "lineTo"](
        x,
        getCrest(x) +
          shift +
          (noise(x * 0.018, shift, 133) - 0.5) * Math.min(shift, 40) * 0.5,
      );
    }
  }

  traceCrest(0);
  context.lineTo(width + 4, height);
  context.lineTo(-4, height);
  context.closePath();
  const water = context.createLinearGradient(0, 18, 0, height);
  water.addColorStop(0, "rgb(196 238 232 / 0.6)");
  water.addColorStop(0.18, "rgb(126 212 214 / 0.7)");
  water.addColorStop(0.6, "rgb(84 186 204 / 0.76)");
  water.addColorStop(1, "rgb(79 169 184 / 0.88)");
  context.fillStyle = water;
  context.fill();

  context.lineCap = "round";
  context.lineJoin = "round";
  for (const [shift, thickness, opacity] of [
    [1, 6, 1],
    [22, 2.4, 0.6],
    [62, 2, 0.42],
    [150, 1.8, 0.3],
    [270, 1.6, 0.22],
  ] as const) {
    traceCrest(shift);
    context.strokeStyle = `rgb(255 255 255 / ${opacity})`;
    context.lineWidth = thickness;
    context.stroke();
  }
  const random = createRandom(37);
  for (let index = 0; index < width * 0.9; index += 1) {
    const x = random() * width;
    const away = random() ** 2 * 40;
    context.beginPath();
    context.arc(
      x,
      getCrest(x) + 2 + away,
      mix(2.7, 0.7, away / 40),
      0,
      Math.PI * 2,
    );
    context.fillStyle = `rgb(255 255 255 / ${mix(0.95, 0.3, away / 40)})`;
    context.fill();
  }
}
