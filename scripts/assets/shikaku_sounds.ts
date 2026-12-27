/**
 * 四角に切れの効果音（frontend/src/games/shikaku/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、鉛筆と定規と、木の物。なぞる音は鉛筆の先が方眼の線を越える小さな当たり、四角を引く音は定規に沿った
 * 鉛筆の「シャッ」と止める当たり、数字とマスの数が合った四角の音は木の物を置く「コトッ」、消す音は消しゴムを2回こする低い擦れにする。
 * クリアは、四角を段ごとに照らすときの、スイッチを入れる当たりと響き（1本を高さを変えて鳴らす）と、木の戸が閉まるような当たりに重ねた和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/shikaku_sounds.ts
 */

import {
  type NoiseOrToneLayer,
  renderNoiseAndToneInPage,
} from "./sound_synthesis/noise_and_tone";
import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

const recipes: readonly Recipe<NoiseOrToneLayer>[] = [
  {
    name: "traced",
    durationMs: 30,
    loudnessDbfs: -46,
    layers: [
      {
        kind: "noise",
        seed: 1,
        atMs: 0,
        decayMs: 3,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 3400, q: 1.1 }],
      },
      {
        kind: "tone",
        frequencyHz: 620,
        atMs: 0,
        decayMs: 4,
        gain: 0.12,
      },
    ],
  },
  {
    name: "walled",
    durationMs: 110,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "noise",
        seed: 2,
        atMs: 0,
        decayMs: 16,
        gain: 0.35,
        filters: [{ type: "bandpass", frequencyHz: 4200, q: 0.9 }],
      },
      {
        kind: "noise",
        seed: 3,
        atMs: 14,
        decayMs: 16,
        gain: 0.4,
        filters: [{ type: "bandpass", frequencyHz: 5600, q: 1.1 }],
      },
      {
        kind: "noise",
        seed: 4,
        atMs: 46,
        decayMs: 2,
        gain: 0.9,
        filters: [{ type: "bandpass", frequencyHz: 2300, q: 0.8 }],
      },
      {
        kind: "tone",
        frequencyHz: 540,
        atMs: 46,
        decayMs: 8,
        gain: 0.22,
      },
    ],
  },
  {
    name: "furnished",
    durationMs: 120,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "noise",
        seed: 5,
        atMs: 0,
        decayMs: 2.5,
        gain: 0.6,
        filters: [{ type: "lowpass", frequencyHz: 1600, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 196,
        atMs: 0,
        attackMs: 1.5,
        decayMs: 20,
        gain: 0.42,
      },
      {
        kind: "tone",
        frequencyHz: 431,
        atMs: 0,
        decayMs: 11,
        gain: 0.24,
      },
      {
        kind: "tone",
        frequencyHz: 880,
        atMs: 1,
        decayMs: 6,
        gain: 0.08,
      },
    ],
  },
  {
    name: "erased",
    durationMs: 110,
    loudnessDbfs: -41,
    layers: [
      {
        kind: "noise",
        seed: 6,
        atMs: 0,
        decayMs: 11,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 1100, q: 0.7 }],
      },
      {
        kind: "noise",
        seed: 7,
        atMs: 48,
        decayMs: 12,
        gain: 0.45,
        filters: [{ type: "bandpass", frequencyHz: 850, q: 0.7 }],
      },
    ],
  },
  {
    name: "lit",
    durationMs: 220,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "noise",
        seed: 8,
        atMs: 0,
        decayMs: 1.5,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 2600, q: 0.9 }],
      },
      {
        kind: "tone",
        frequencyHz: 784,
        atMs: 6,
        attackMs: 6,
        decayMs: 55,
        gain: 0.3,
      },
      {
        kind: "tone",
        frequencyHz: 1176,
        atMs: 6,
        attackMs: 6,
        decayMs: 38,
        gain: 0.12,
      },
      {
        kind: "tone",
        frequencyHz: 1568,
        atMs: 6,
        attackMs: 6,
        decayMs: 24,
        gain: 0.06,
      },
    ],
  },
  {
    name: "housed",
    durationMs: 760,
    loudnessDbfs: -28,
    layers: [
      {
        kind: "noise",
        seed: 9,
        atMs: 0,
        decayMs: 7,
        gain: 0.5,
        filters: [{ type: "lowpass", frequencyHz: 700, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 98,
        atMs: 0,
        attackMs: 2,
        decayMs: 34,
        gain: 0.4,
      },
      {
        kind: "tone",
        frequencyHz: 196,
        atMs: 0,
        attackMs: 2,
        decayMs: 20,
        gain: 0.16,
      },
      {
        kind: "tone",
        frequencyHz: 261.63,
        atMs: 0,
        attackMs: 10,
        decayMs: 215,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 392,
        atMs: 16,
        attackMs: 10,
        decayMs: 195,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 523.25,
        atMs: 32,
        attackMs: 10,
        decayMs: 175,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 659.25,
        atMs: 48,
        attackMs: 10,
        decayMs: 155,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 784,
        atMs: 64,
        attackMs: 10,
        decayMs: 130,
        gain: 0.2,
      },
    ],
  },
];

await exportRecipeSounds("shikaku", recipes, renderNoiseAndToneInPage);
