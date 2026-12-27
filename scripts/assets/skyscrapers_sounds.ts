// ビルディングパズルの効果音（frontend/src/games/skyscrapers/assets/sounds/*.flac）を書き出す。
//
// 素材は、積み重ねる木のブロックと、字を書く鉛筆。クリアは、ビルの壁が階ごとに明るくなるときの響きを、
// 同じ木の板を叩いた鳴りに薄い光の倍音を重ねて作る。録音は使わず、音の定義を Chromium の OfflineAudioContext で描き、
// 50ms 窓の最大 RMS をそろえてから ffmpeg で FLAC にする。
//
//   bun scripts/assets/skyscrapers_sounds.ts [--output <書き出し先>]
//
// playwright（scripts/playwright-load.cjs が探す所にあるもの）と ffmpeg（6.1）が要る。
import {
  exportStruckSounds,
  type SoundDefinition,
  type SoundLayer,
} from "./sound_synthesis/struck_sounds";

/** 中の詰まった木の塊を打ったときの部分音の比。棒より詰まっていて、音程がはっきり立たない。 */
const WOOD_BLOCK_RATIOS = [1, 1.62, 2.71];
/** 木琴の板の部分音の比。2つ目を2オクターブ上に合わせて削ってある。 */
const WOOD_BAR_RATIOS = [1, 4, 9.2];

type LightStrike = { gainDb: number; decayMs: number; seed: number };

/** 木の板の鳴りに、薄い倍音（3倍音とわずかにずれた対）を遅れて重ねる。 */
function lightStrike(
  frequency: number,
  startMs: number,
  { gainDb, decayMs, seed }: LightStrike,
): SoundLayer[] {
  return [
    {
      kind: "partials",
      frequency,
      ratios: WOOD_BAR_RATIOS,
      gainsDb: [gainDb, gainDb - 15, gainDb - 30],
      decaysMs: [decayMs, decayMs * 0.25, decayMs * 0.08],
      startMs,
    },
    {
      kind: "partials",
      frequency,
      ratios: [2.997, 3.006],
      gainsDb: [gainDb - 21, gainDb - 21],
      decaysMs: [decayMs * 1.1, decayMs * 1.1],
      startMs: startMs + 8,
    },
    {
      kind: "noise",
      filter: "bandpass",
      frequency: 1_900,
      q: 1,
      gainDb: gainDb - 18,
      attackMs: 0.4,
      decayMs: 2,
      startMs,
      seed,
    },
  ];
}

const C4 = 261.63;
const G4 = 392;
const C5 = 523.25;
const E5 = 659.26;
const G5 = 783.99;

/**
 * - `built`: 木のブロックを台に置く「とん」。角の当たり（中域の雑音）、塊の鳴り、台が受ける低い鳴り。
 * - `demolished`: つまみ上げる音。縁がこすれる柔らかい立ち上がりと塊の短い鳴りだけで、台の低い鳴りは無い。
 * - `memo-written`: 鉛筆の2画。`memo-erased`: 消しゴムの1こすり。
 * - `cleared-floor`: 1つの階の壁が明るくなるときの音。階の高さに応じて再生の速さを変えて鳴らす。
 * - `cleared-finish`: すべてのビルの屋上が明るくなるときの音。C の長三和音。
 */
const soundDefinitions: readonly SoundDefinition[] = [
  {
    name: "built",
    lengthMs: 110,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 1_700,
        q: 0.8,
        gainDb: 2,
        attackMs: 0.3,
        decayMs: 2.2,
        startMs: 0,
        seed: 11,
      },
      {
        kind: "partials",
        frequency: 530,
        ratios: WOOD_BLOCK_RATIOS,
        gainsDb: [0, -4, -10],
        decaysMs: [15, 10, 5],
        startMs: 0.4,
      },
      {
        kind: "partials",
        frequency: 210,
        ratios: [1],
        gainsDb: [-10],
        decaysMs: [14],
        startMs: 0.8,
      },
    ],
    rms50Db: -37,
    floorDb: -38,
    fadeMs: 14,
  },
  {
    name: "demolished",
    lengthMs: 80,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 1_300,
        q: 0.9,
        gainDb: 0,
        attackMs: 7,
        decayMs: 9,
        startMs: 0,
        seed: 21,
      },
      {
        kind: "partials",
        frequency: 640,
        ratios: WOOD_BLOCK_RATIOS,
        gainsDb: [-7, -13, -20],
        decaysMs: [12, 7, 4],
        startMs: 3,
      },
    ],
    rms50Db: -39.5,
    floorDb: -34,
    fadeMs: 12,
  },
  {
    name: "memo-written",
    lengthMs: 60,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 2_900,
        q: 1.4,
        gainDb: -2,
        attackMs: 3,
        decayMs: 4,
        startMs: 0,
        seed: 31,
      },
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 2_300,
        q: 1.4,
        gainDb: 0,
        attackMs: 4,
        decayMs: 6,
        startMs: 22,
        seed: 32,
      },
    ],
    rms50Db: -44,
    floorDb: -32,
    fadeMs: 10,
  },
  {
    name: "memo-erased",
    lengthMs: 55,
    layers: [
      {
        kind: "noise",
        filter: "bandpass",
        frequency: 1_500,
        q: 0.8,
        gainDb: 0,
        attackMs: 8,
        decayMs: 9,
        startMs: 0,
        seed: 41,
      },
    ],
    rms50Db: -44.5,
    floorDb: -32,
    fadeMs: 12,
  },
  {
    name: "cleared-floor",
    lengthMs: 260,
    layers: lightStrike(C5, 0, { gainDb: 0, decayMs: 62, seed: 51 }),
    rms50Db: -35.5,
    floorDb: -38,
    fadeMs: 45,
  },
  {
    name: "cleared-finish",
    lengthMs: 620,
    layers: [
      ...lightStrike(C4, 0, { gainDb: -3, decayMs: 165, seed: 61 }),
      ...lightStrike(G4, 10, { gainDb: -3, decayMs: 155, seed: 62 }),
      ...lightStrike(C5, 20, { gainDb: -1, decayMs: 150, seed: 63 }),
      ...lightStrike(E5, 30, { gainDb: -3, decayMs: 140, seed: 64 }),
      ...lightStrike(G5, 40, { gainDb: -4, decayMs: 130, seed: 65 }),
    ],
    rms50Db: -29,
    floorDb: -38,
    fadeMs: 110,
  },
];

await exportStruckSounds("skyscrapers", soundDefinitions);
