// 魔方陣の効果音（frontend/src/games/magic-square/assets/sounds/*.flac）を書き出す。
//
// 素材は石。数を置く音は、数を刻んだ石の札が石の盤のくぼみに収まる乾いた接触に、札の短い鳴りを添える。
// クリアは石の打楽器（磬）の響きで、行・縦の列・斜めの3段と仕上げの和音にする。録音は使わず、音の定義を
// Chromium の OfflineAudioContext で描き、50ms 窓の最大 RMS をそろえてから ffmpeg で FLAC にする。
//
//   bun scripts/assets/magic_square_sounds.ts [--output <書き出し先>]
//
// playwright（scripts/playwright-load.cjs が探す所にあるもの）と ffmpeg（6.1）が要る。
// 同じ版の Chromium と ffmpeg でも、OfflineAudioContext の描画の浮動小数点の
// わずかな違いで、16bit にした標本の最下位ビットが実行ごとに変わることがある（試した範囲では cleared-diagonal の1標本）。
import { SAMPLE_RATE } from "./sound_synthesis/sample_rate";
import {
  exportStruckSounds,
  type SoundDefinition,
  type SoundLayer,
  samples,
} from "./sound_synthesis/struck_sounds";

/** 石の板を叩いたときの部分音の比。両端が自由な棒の振動の比で、磬や石琴の鳴りに近い。 */
const STONE_BAR_RATIOS = [1, 2.756, 5.404];

/** 鳴り始めをずらした石の打撃（部分音と、ばちの当たりの雑音）。 */
function stoneStrike(
  frequency: number,
  startMs: number,
  { gainDb, decayMs, seed }: { gainDb: number; decayMs: number; seed: number },
): SoundLayer[] {
  return [
    {
      kind: "partials",
      frequency,
      ratios: STONE_BAR_RATIOS,
      gainsDb: [gainDb, gainDb - 12, gainDb - 24],
      decaysMs: [decayMs, decayMs * 0.32, decayMs * 0.12],
      startMs,
    },
    {
      kind: "noise",
      filter: "bandpass",
      frequency: 3_800,
      q: 1.2,
      gainDb: gainDb - 16,
      attackMs: 0.3,
      decayMs: 1.2,
      startMs,
      seed,
    },
  ];
}

const C5 = 523.25;
const E5 = 659.26;
const G5 = 783.99;
const C6 = 1046.5;
const C4 = 261.63;

/**
 * - `placed`: 札がくぼみに当たる乾いた接触（高い帯域の雑音）、くぼみの底に収まる低い鳴り、札そのものの短い鳴り。
 * - `removed`: 札をくぼみから持ち上げる、縁をこする柔らかい立ち上がりと、置く音と同じ札の鳴り。くぼみの底の低い鳴りは無く、
 *   置く音より小さく短い。
 * - `rejected`: 札が入らずに当たって止まる、低く鈍い打撃。札の鳴りを抑え、責めない短さにする。
 * - `memo-written`・`memo-erased`: 石に細く書く・こすって消す音。置く音より小さく短い。
 * - クリアの3段は、どの向きも同じ高さ（G5）を上に保ち、下に E5・C5 を重ねて厚くする。仕上げは C の長三和音で開く。
 */
const soundDefinitions: readonly SoundDefinition[] = [
  {
    name: "placed",
    lengthMs: 90,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 3_200,
        q: 0.9,
        gainDb: 0,
        attackMs: 0.2,
        decayMs: 1.6,
        startMs: 0,
        seed: 11,
      },
      {
        kind: "noise",
        filter: "lowpass",
        frequency: 520,
        q: 0.7,
        gainDb: -6,
        attackMs: 1,
        decayMs: 6,
        startMs: 0.5,
        seed: 12,
      },
      {
        kind: "partials",
        frequency: 240,
        ratios: [1],
        gainsDb: [-9],
        decaysMs: [12],
        startMs: 0.5,
      },
      {
        kind: "partials",
        frequency: 1_480,
        ratios: [1, 2.31, 3.86],
        gainsDb: [-10, -17, -24],
        decaysMs: [16, 8, 5],
        startMs: 0.3,
      },
    ],
    rms50Db: -36.8,
    floorDb: -40,
    fadeMs: 12,
  },
  {
    name: "removed",
    lengthMs: 60,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 2_400,
        q: 1,
        gainDb: 0,
        attackMs: 5,
        decayMs: 8,
        startMs: 0,
        seed: 15,
      },
      {
        kind: "partials",
        frequency: 1_480,
        ratios: [1, 2.31, 3.86],
        gainsDb: [-6, -13, -20],
        decaysMs: [14, 7, 4],
        startMs: 2,
      },
    ],
    rms50Db: -39.5,
    floorDb: -36,
    fadeMs: 10,
  },
  {
    name: "rejected",
    lengthMs: 120,
    layers: [
      {
        kind: "noise",
        filter: "lowpass",
        frequency: 1_100,
        q: 0.7,
        gainDb: 0,
        attackMs: 0.8,
        decayMs: 8,
        startMs: 0,
        seed: 21,
      },
      {
        kind: "partials",
        frequency: 410,
        ratios: [1, 2.42],
        gainsDb: [-6, -16],
        decaysMs: [24, 8],
        startMs: 0.5,
      },
    ],
    rms50Db: -37,
    floorDb: -40,
    fadeMs: 15,
  },
  {
    name: "memo-written",
    lengthMs: 50,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 5_600,
        q: 1.6,
        gainDb: -4,
        attackMs: 2,
        decayMs: 4,
        startMs: 0,
        seed: 31,
      },
      {
        kind: "partials",
        frequency: 3_100,
        ratios: [1],
        gainsDb: [0],
        decaysMs: [8],
        startMs: 0.5,
      },
    ],
    rms50Db: -44,
    floorDb: -36,
    fadeMs: 8,
  },
  {
    name: "memo-erased",
    lengthMs: 45,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 2_600,
        q: 1.1,
        gainDb: 0,
        attackMs: 4,
        decayMs: 6,
        startMs: 0,
        seed: 41,
      },
    ],
    rms50Db: -45,
    floorDb: -36,
    fadeMs: 10,
  },
  {
    name: "cleared-row",
    lengthMs: 240,
    layers: stoneStrike(G5, 0, { gainDb: 0, decayMs: 68, seed: 51 }),
    rms50Db: -35.6,
    floorDb: -38,
    fadeMs: 45,
  },
  {
    name: "cleared-column",
    lengthMs: 240,
    layers: [
      ...stoneStrike(G5, 0, { gainDb: 0, decayMs: 70, seed: 61 }),
      ...stoneStrike(E5, 6, { gainDb: -4, decayMs: 70, seed: 62 }),
    ],
    rms50Db: -35.2,
    floorDb: -38,
    fadeMs: 45,
  },
  {
    name: "cleared-diagonal",
    lengthMs: 240,
    layers: [
      ...stoneStrike(G5, 0, { gainDb: 0, decayMs: 72, seed: 71 }),
      ...stoneStrike(E5, 6, { gainDb: -4, decayMs: 72, seed: 72 }),
      ...stoneStrike(C5, 12, { gainDb: -5, decayMs: 72, seed: 73 }),
    ],
    rms50Db: -34.8,
    floorDb: -38,
    fadeMs: 45,
  },
  {
    name: "cleared-finish",
    lengthMs: 540,
    layers: [
      ...stoneStrike(C5, 0, { gainDb: -2, decayMs: 150, seed: 81 }),
      ...stoneStrike(E5, 8, { gainDb: -3, decayMs: 142, seed: 82 }),
      ...stoneStrike(G5, 16, { gainDb: -2, decayMs: 136, seed: 83 }),
      ...stoneStrike(C6, 24, { gainDb: 0, decayMs: 122, seed: 84 }),
      {
        kind: "partials",
        frequency: C4,
        ratios: [1, 2],
        gainsDb: [-6, -15],
        decaysMs: [140, 50],
        startMs: 0,
      },
    ],
    rms50Db: -29,
    floorDb: -38,
    fadeMs: 100,
  },
];

function biquad(
  signal: Float64Array,
  b: readonly number[],
  a: readonly number[],
): Float64Array {
  const [a0, a1, a2] = a as [number, number, number];
  const [b0, b1, b2] = (b as [number, number, number]).map(
    (value) => value / a0,
  ) as [number, number, number];
  const output = new Float64Array(signal.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let index = 0; index < signal.length; index += 1) {
    const x = signal[index]!;
    const y = b0 * x + b1 * x1 + b2 * x2 - (a1 / a0) * y1 - (a2 / a0) * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    output[index] = y;
  }
  return output;
}

/** ITU-R BS.1770 の K 特性。tsume_shogi_sounds.py の `k_weight` と同じ係数（RBJ の式）。 */
function kWeight(signal: Float64Array): Float64Array {
  const amplitude = 10 ** (4 / 40);
  let omega = (2 * Math.PI * 1500) / SAMPLE_RATE;
  let alpha = Math.sin(omega) / (2 * (1 / Math.SQRT2));
  const root = 2 * Math.sqrt(amplitude) * alpha;
  let cos = Math.cos(omega);
  const shelfB = [
    amplitude * (amplitude + 1 + (amplitude - 1) * cos + root),
    -2 * amplitude * (amplitude - 1 + (amplitude + 1) * cos),
    amplitude * (amplitude + 1 + (amplitude - 1) * cos - root),
  ];
  const shelfA = [
    amplitude + 1 - (amplitude - 1) * cos + root,
    2 * (amplitude - 1 - (amplitude + 1) * cos),
    amplitude + 1 - (amplitude - 1) * cos - root,
  ];
  omega = (2 * Math.PI * 38) / SAMPLE_RATE;
  alpha = Math.sin(omega) / (2 * 0.5);
  cos = Math.cos(omega);
  const passB = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
  const passA = [1 + alpha, -2 * cos, 1 - alpha];
  return biquad(biquad(signal, shelfB, shelfA), passB, passA);
}

/** 短い音でも窓が収まるように無音を足す。 */
function momentaryLoudness(signal: Float64Array): number {
  const window = samples(400);
  const padded = new Float64Array(signal.length + window * 2);
  padded.set(signal, window);
  const weighted = kWeight(padded);
  let running = 0;
  for (let index = 0; index < window; index += 1) {
    running += weighted[index]! ** 2;
  }
  let best = running;
  for (let index = window; index < weighted.length; index += 1) {
    running += weighted[index]! ** 2 - weighted[index - window]! ** 2;
    best = Math.max(best, running);
  }
  return -0.691 + 10 * Math.log10(best / window + 1e-15);
}

await exportStruckSounds("magic-square", soundDefinitions, [
  { title: "LUFS(400ms)", measure: momentaryLoudness },
]);
