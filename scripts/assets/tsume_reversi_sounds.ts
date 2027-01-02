/**
 * 詰めリバーシの効果音（frontend/src/games/tsume-reversi/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、表が黒・裏が白の樹脂の石と、布を張った盤。石を置く音は、樹脂の面が布に当たる短く鈍い「ぱち」、裏返る音は、石の縁が
 * 盤に当たる、置く音より高く軽い「かち」にする。白の音は、黒の音を低く小さくして鳴らすので、ファイルを分けない。
 * 置けない音は、石が布に触れて浮くこもった音、白が残って終わる音は、石を伏せるような低い音。クリアの閉じる音は、
 * 全部の石が寝た盤の、樹脂の丸い響きにする。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/tsume_reversi_sounds.ts
 */

import {
  type NoiseOrToneLayer,
  renderNoiseAndToneInPage,
} from "./sound_synthesis/noise_and_tone";
import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

/** 樹脂の面が布の盤に当たる音。`bodyHz` は石そのものの短い鳴り。 */
function placedStone(seed: number, bodyHz: number): NoiseOrToneLayer[] {
  return [
    {
      kind: "noise",
      seed,
      atMs: 0,
      decayMs: 3.2,
      gain: 0.9,
      filters: [{ type: "bandpass", frequencyHz: bodyHz * 1.25, q: 0.9 }],
    },
    { kind: "tone", frequencyHz: bodyHz, atMs: 0, decayMs: 9, gain: 0.34 },
    {
      kind: "tone",
      frequencyHz: bodyHz * 2.3,
      atMs: 0,
      decayMs: 4,
      gain: 0.1,
    },
    {
      kind: "tone",
      frequencyHz: 190,
      atMs: 0,
      attackMs: 2,
      decayMs: 14,
      gain: 0.16,
    },
  ];
}

/** 石の縁が盤に当たる音。布に沈む低い鳴りは付けない。 */
function flippedStone(seed: number, edgeHz: number): NoiseOrToneLayer[] {
  return [
    {
      kind: "noise",
      seed,
      atMs: 0,
      decayMs: 1.8,
      gain: 0.7,
      filters: [{ type: "bandpass", frequencyHz: edgeHz, q: 1.4 }],
    },
    { kind: "tone", frequencyHz: edgeHz, atMs: 0, decayMs: 5, gain: 0.3 },
    {
      kind: "tone",
      frequencyHz: edgeHz * 0.43,
      atMs: 0,
      decayMs: 6,
      gain: 0.12,
    },
  ];
}

const recipes: readonly Recipe<NoiseOrToneLayer>[] = [
  {
    name: "placed-1",
    durationMs: 80,
    loudnessDbfs: -38,
    layers: placedStone(21, 800),
  },
  {
    name: "placed-2",
    durationMs: 80,
    loudnessDbfs: -38,
    layers: placedStone(22, 860),
  },
  {
    name: "flipped-1",
    durationMs: 50,
    loudnessDbfs: -43,
    layers: flippedStone(31, 2_000),
  },
  {
    name: "flipped-2",
    durationMs: 50,
    loudnessDbfs: -43,
    layers: flippedStone(32, 2_120),
  },
  {
    name: "flipped-3",
    durationMs: 50,
    loudnessDbfs: -43,
    layers: flippedStone(33, 1_900),
  },
  {
    name: "rejected",
    durationMs: 100,
    loudnessDbfs: -40,
    layers: [
      {
        kind: "noise",
        seed: 41,
        atMs: 0,
        decayMs: 9,
        gain: 0.6,
        filters: [{ type: "lowpass", frequencyHz: 520, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 330,
        glide: { toFrequencyHz: 270, timeConstantMs: 20 },
        atMs: 0,
        attackMs: 3,
        decayMs: 18,
        gain: 0.24,
      },
    ],
  },
  {
    name: "whites-remained",
    durationMs: 320,
    loudnessDbfs: -34,
    layers: [
      {
        kind: "noise",
        seed: 51,
        atMs: 0,
        decayMs: 12,
        gain: 0.25,
        filters: [{ type: "lowpass", frequencyHz: 420, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 247,
        glide: { toFrequencyHz: 196, timeConstantMs: 60 },
        atMs: 0,
        attackMs: 10,
        decayMs: 75,
        gain: 0.3,
      },
      {
        kind: "tone",
        frequencyHz: 494,
        glide: { toFrequencyHz: 392, timeConstantMs: 60 },
        atMs: 0,
        attackMs: 10,
        decayMs: 50,
        gain: 0.14,
      },
    ],
  },
  {
    name: "all-black",
    durationMs: 800,
    loudnessDbfs: -30,
    layers: [
      {
        kind: "noise",
        seed: 61,
        atMs: 0,
        decayMs: 4,
        gain: 0.2,
        filters: [{ type: "bandpass", frequencyHz: 1_000, q: 0.9 }],
      },
      {
        kind: "tone",
        frequencyHz: 261.63,
        atMs: 0,
        attackMs: 4,
        decayMs: 230,
        gain: 0.24,
      },
      {
        kind: "tone",
        frequencyHz: 392,
        atMs: 0,
        attackMs: 4,
        decayMs: 200,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 659.26,
        atMs: 0,
        attackMs: 4,
        decayMs: 150,
        gain: 0.13,
      },
      {
        kind: "tone",
        frequencyHz: 1_046.5,
        atMs: 0,
        attackMs: 3,
        decayMs: 70,
        gain: 0.06,
      },
    ],
  },
];

await exportRecipeSounds("tsume-reversi", recipes, renderNoiseAndToneInPage);
