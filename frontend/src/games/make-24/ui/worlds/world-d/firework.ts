import {
  clearTimes,
  LOOK_UP_RATIO,
} from "@/games/make-24/ui/worlds/world-d/scene";

// 炭の橙・ほの白い光・朱の3色だけで描く。
const AMBER = "#f0a044";
const PALE = "#fff0cf";
const RED = "#e2503a";

export type FireworkScene = {
  width: number;
  height: number;
  /** 見上げる前の、筒の口と作業台の奥の縁。 */
  mouthX: number;
  mouthY: number;
  benchY: number;
  horizonY: number;
};

export type Dot = { x: number; y: number };

type Star = { x: number; y: number; reach: number; seed: number };

/** 球の上にむらなく並べた星。正面と背面へ飛ぶものは、真ん中の字に重なるので省く。 */
function createShell(count: number, reach: number, minimum: number): Star[] {
  const stars: Star[] = [];
  for (let index = 0; index < count; index += 1) {
    const depth = 1 - (2 * (index + 0.5)) / count;
    const flat = Math.sqrt(1 - depth * depth);
    if (flat < minimum) {
      continue;
    }
    const angle = index * 2.399963;
    const seed = (Math.sin(index * 127.1) * 43758.5453) % 1;
    stars.push({
      x: Math.cos(angle) * flat,
      y: Math.sin(angle) * flat,
      reach: reach * (0.93 + Math.abs(seed) * 0.13),
      seed: Math.abs(seed),
    });
  }
  return stars;
}

const outerShell = createShell(260, 1, 0.5);
const innerShell = createShell(96, 0.76, 0.8);

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function getBurst({ width, height }: FireworkScene) {
  return {
    x: width / 2,
    y: height * 0.375,
    radius: Math.min(width * 0.485, height * 0.33),
  };
}

const TRAIL_STEPS = 14;

function drawShell(
  context: CanvasRenderingContext2D,
  shell: readonly Star[],
  burst: { x: number; y: number; radius: number },
  age: number,
  colors: { trail: string; head: string },
): void {
  const spread = 1 - Math.exp(-4.2 * age);
  const drop = burst.radius * 0.1 * age * age;
  // 光の尾は、内側から先に消えていく。
  const inner = spread * clamp(0.02 + age * 0.62) * 0.92;
  const at = (star: Star, fraction: number) => ({
    x: burst.x + star.x * star.reach * burst.radius * fraction,
    y:
      burst.y +
      star.y * star.reach * burst.radius * fraction +
      drop * (fraction / spread) ** 2,
  });
  context.lineCap = "round";
  context.strokeStyle = colors.trail;
  for (let step = 0; step < TRAIL_STEPS; step += 1) {
    const from = inner + ((spread - inner) * step) / TRAIL_STEPS;
    const to = inner + ((spread - inner) * (step + 1)) / TRAIL_STEPS;
    const strength = (step + 1) / TRAIL_STEPS;
    context.globalAlpha = 0.08 + 0.8 * strength ** 1.6;
    context.lineWidth = burst.radius * (0.003 + 0.0065 * strength);
    context.beginPath();
    for (const star of shell) {
      const start = at(star, from);
      const end = at(star, to);
      context.moveTo(start.x, start.y);
      context.lineTo(end.x, end.y);
    }
    context.stroke();
  }
  // 尾からこぼれる火の粉。
  context.fillStyle = colors.trail;
  const tick = Math.floor(age * 14);
  for (const star of shell) {
    for (let index = 0; index < 4; index += 1) {
      const noise =
        Math.abs(Math.sin((star.seed * 91 + index * 7.3) * 53.7 + tick)) % 1;
      if (noise < 0.45) {
        continue;
      }
      const place = at(star, spread * (0.62 + index * 0.1));
      context.globalAlpha = (noise - 0.3) * clamp(age * 2);
      const size = burst.radius * 0.0085;
      context.fillRect(
        place.x + (star.seed - 0.5) * burst.radius * 0.07,
        place.y + drop * (0.25 + 0.5 * star.seed),
        size,
        size,
      );
    }
  }
  context.globalAlpha = 1;
  context.fillStyle = colors.head;
  context.beginPath();
  for (const star of shell) {
    const head = at(star, spread);
    const size = burst.radius * (0.006 + 0.006 * star.seed);
    context.moveTo(head.x + size, head.y);
    context.arc(head.x, head.y, size, 0, Math.PI * 2);
  }
  context.fill();
}

/** 打ち上げから開いた後までを、時刻だけから描く。`time` はクリアしてからのミリ秒。 */
export function drawFirework(
  context: CanvasRenderingContext2D,
  scene: FireworkScene,
  digits: readonly Dot[],
  time: number,
): void {
  const burst = getBurst(scene);
  const down = scene.height * LOOK_UP_RATIO;
  if (time < clearTimes.launch) {
    return;
  }
  if (time < clearTimes.burst + 120) {
    // 昇っていく玉と、その尾。
    const start = scene.mouthY + down * 0.82;
    const rise = (moment: number) => {
      const part = clamp(
        (moment - clearTimes.launch) / (clearTimes.burst - clearTimes.launch),
      );
      const eased = 1 - (1 - part) ** 1.7;
      return {
        x: burst.x + Math.sin(part * 15) * burst.radius * 0.012,
        y: start + (burst.y - start) * eased,
      };
    };
    context.lineCap = "round";
    context.strokeStyle = AMBER;
    const fade = 1 - clamp((time - clearTimes.burst) / 120);
    for (let step = 0; step < 16; step += 1) {
      const from = rise(time - step * 11);
      const to = rise(time - (step + 1) * 11);
      context.globalAlpha = (1 - step / 16) ** 1.4 * fade;
      context.lineWidth = burst.radius * 0.03 * (1 - step / 18);
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.lineTo(to.x, to.y);
      context.stroke();
    }
    if (time < clearTimes.burst) {
      const head = rise(time);
      context.globalAlpha = 1;
      context.fillStyle = PALE;
      context.beginPath();
      context.arc(head.x, head.y, burst.radius * 0.024, 0, Math.PI * 2);
      context.fill();
    }
  }
  if (time < clearTimes.burst) {
    context.globalAlpha = 1;
    return;
  }

  const age = (time - clearTimes.burst) / 1000 + 0.03;
  drawShell(context, outerShell, burst, age, { trail: AMBER, head: PALE });

  // 字と式の後ろだけ、尾を先に消して夜空へ戻す。
  context.save();
  context.globalCompositeOperation = "destination-out";
  context.translate(burst.x, burst.y + burst.radius * 0.02);
  context.scale(1, 0.62);
  const clearing = context.createRadialGradient(
    0,
    0,
    0,
    0,
    0,
    burst.radius * 0.8,
  );
  clearing.addColorStop(0, "rgb(0 0 0 / 1)");
  clearing.addColorStop(0.6, "rgb(0 0 0 / 0.9)");
  clearing.addColorStop(1, "rgb(0 0 0 / 0)");
  context.globalAlpha = clamp((age - 0.12) / 0.4);
  context.fillStyle = clearing;
  context.beginPath();
  context.arc(0, 0, burst.radius * 0.8, 0, Math.PI * 2);
  context.fill();
  context.restore();

  drawShell(context, innerShell, burst, age, { trail: RED, head: RED });

  // 星が「24」の形に開く。
  const settle = 1 - Math.exp(-7 * age);
  const size = burst.radius * 0.0125;
  context.globalAlpha = 1;
  context.fillStyle = PALE;
  context.beginPath();
  for (const dot of digits) {
    const x = burst.x + dot.x * settle;
    const y = burst.y + dot.y * settle;
    context.moveTo(x + size, y);
    context.arc(x, y, size, 0, Math.PI * 2);
  }
  context.fill();

  // 川面の映り込み。
  const waterTop = scene.horizonY + down;
  const waterHeight = scene.benchY - scene.horizonY;
  context.fillStyle = AMBER;
  for (let row = 0; row < 9; row += 1) {
    const near = row / 9;
    const sway = Math.sin(row * 2.4 + age * 5);
    const width = burst.radius * (0.8 + 0.8 * near) * (1 + sway * 0.18);
    context.globalAlpha = 0.5 * clamp(age * 5) * (1 - near * 0.45);
    context.fillRect(
      burst.x - width / 2 + sway * burst.radius * 0.07,
      waterTop + waterHeight * (0.06 + near * 0.9),
      width,
      Math.max(1.5, waterHeight * 0.022),
    );
  }
  context.globalAlpha = 1;
}

/** 「24」の字を、星の並びにする。 */
export function createDigitDots(
  { radius }: { radius: number },
  fontFamily: string,
): Dot[] {
  const fontSize = radius * 0.7;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(fontSize * 1.6);
  canvas.height = Math.ceil(fontSize * 1.2);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    return [];
  }
  context.font = `800 ${fontSize}px ${fontFamily}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("24", canvas.width / 2, canvas.height / 2);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const pitch = radius * 0.029;
  const dots: Dot[] = [];
  let row = 0;
  for (let y = pitch / 2; y < canvas.height; y += pitch * 0.866) {
    for (let x = row % 2 ? pitch : pitch / 2; x < canvas.width; x += pitch) {
      const alpha =
        data[(Math.round(y) * canvas.width + Math.round(x)) * 4 + 3] ?? 0;
      if (alpha > 110) {
        dots.push({
          x: x - canvas.width / 2,
          y: y - canvas.height / 2 - radius * 0.1,
        });
      }
    }
    row += 1;
  }
  return dots;
}
