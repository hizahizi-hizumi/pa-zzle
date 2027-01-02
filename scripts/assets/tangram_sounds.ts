/**
 * タングラムの効果音（frontend/src/games/tangram/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、厚紙を切り抜いた7枚を机の上で動かす音。置く音は厚紙が机に着く乾いた当たり、回す音は紙が机を擦る音、裏返す音は
 * 浮いて倒れる2つの当たり、戻す音は紙を引く音、置けない音はこもった当たりにする。置いた所が正解だと聞こえないよう、
 * 操作の音には音程の分かる響きを付けない。
 * クリアは、7枚を順にはじく音と、レ・ラ・ミの丸い響き。はじく音は1本だけ作り、鳴らすときに高さを変える。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/tangram_sounds.ts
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
    name: "piece-placed",
    durationMs: 80,
    loudnessDbfs: -37,
    layers: [
      {
        kind: "noise",
        seed: 11,
        atMs: 0,
        decayMs: 8,
        gain: 0.8,
        filters: [
          { type: "highpass", frequencyHz: 450 },
          { type: "lowpass", frequencyHz: 1700 },
        ],
      },
      {
        kind: "noise",
        seed: 12,
        atMs: 0,
        decayMs: 4,
        gain: 0.3,
        filters: [
          { type: "highpass", frequencyHz: 1400 },
          { type: "lowpass", frequencyHz: 4200 },
        ],
      },
      { kind: "tone", frequencyHz: 290, atMs: 0, decayMs: 10, gain: 0.07 },
    ],
  },
  {
    name: "piece-turned",
    durationMs: 44,
    loudnessDbfs: -44,
    layers: [
      {
        kind: "noise",
        seed: 21,
        atMs: 0,
        decayMs: 7,
        gain: 0.6,
        filters: [
          { type: "highpass", frequencyHz: 800 },
          { type: "lowpass", frequencyHz: 2400 },
        ],
      },
      {
        kind: "noise",
        seed: 22,
        atMs: 12,
        decayMs: 6,
        gain: 0.35,
        filters: [
          { type: "highpass", frequencyHz: 1100 },
          { type: "lowpass", frequencyHz: 3200 },
        ],
      },
    ],
  },
  {
    name: "piece-flipped",
    durationMs: 110,
    loudnessDbfs: -41,
    layers: [
      {
        kind: "noise",
        seed: 31,
        atMs: 0,
        decayMs: 7,
        gain: 0.4,
        filters: [
          { type: "highpass", frequencyHz: 1000 },
          { type: "lowpass", frequencyHz: 3200 },
        ],
      },
      {
        kind: "noise",
        seed: 32,
        atMs: 48,
        decayMs: 8,
        gain: 0.8,
        filters: [
          { type: "highpass", frequencyHz: 380 },
          { type: "lowpass", frequencyHz: 1400 },
        ],
      },
    ],
  },
  {
    name: "piece-returned",
    durationMs: 90,
    loudnessDbfs: -42,
    layers: [
      {
        kind: "noise",
        seed: 41,
        atMs: 0,
        decayMs: 5,
        gain: 0.3,
        filters: [
          { type: "highpass", frequencyHz: 500 },
          { type: "lowpass", frequencyHz: 1500 },
        ],
      },
      {
        kind: "noise",
        seed: 42,
        atMs: 9,
        decayMs: 18,
        gain: 0.5,
        filters: [
          { type: "highpass", frequencyHz: 520 },
          { type: "lowpass", frequencyHz: 1700 },
        ],
      },
    ],
  },
  {
    name: "placement-rejected",
    durationMs: 120,
    loudnessDbfs: -40,
    layers: [
      {
        kind: "noise",
        seed: 51,
        atMs: 0,
        decayMs: 17,
        gain: 0.8,
        filters: [
          { type: "highpass", frequencyHz: 240 },
          { type: "lowpass", frequencyHz: 620 },
        ],
      },
      {
        kind: "noise",
        seed: 52,
        atMs: 30,
        decayMs: 20,
        gain: 0.45,
        filters: [
          { type: "highpass", frequencyHz: 240 },
          { type: "lowpass", frequencyHz: 560 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 262,
        atMs: 0,
        attackMs: 3,
        decayMs: 18,
        gain: 0.07,
      },
    ],
  },
  {
    name: "cleared-step",
    durationMs: 160,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "tone",
        frequencyHz: 587.33,
        atMs: 0,
        attackMs: 2,
        decayMs: 42,
        gain: 0.3,
      },
      {
        kind: "tone",
        frequencyHz: 1761.99,
        atMs: 0,
        attackMs: 2,
        decayMs: 17,
        gain: 0.06,
      },
      {
        kind: "noise",
        seed: 61,
        atMs: 0,
        decayMs: 5,
        gain: 0.2,
        filters: [
          { type: "highpass", frequencyHz: 300 },
          { type: "lowpass", frequencyHz: 1400 },
        ],
      },
    ],
  },
  {
    name: "cleared-chord",
    durationMs: 700,
    loudnessDbfs: -33,
    layers: [
      {
        kind: "tone",
        frequencyHz: 587.33,
        atMs: 0,
        attackMs: 8,
        decayMs: 180,
        gain: 0.25,
      },
      {
        kind: "tone",
        frequencyHz: 880,
        atMs: 0,
        attackMs: 8,
        decayMs: 165,
        gain: 0.18,
      },
      {
        kind: "tone",
        frequencyHz: 1318.51,
        atMs: 0,
        attackMs: 8,
        decayMs: 125,
        gain: 0.09,
      },
    ],
  },
];

await exportRecipeSounds("tangram", recipes, renderNoiseAndToneInPage);
