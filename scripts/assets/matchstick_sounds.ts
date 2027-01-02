/**
 * マッチ棒パズルの効果音（frontend/src/games/matchstick/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、机に置く細い木の軸と、軸の頭にともる火。置く音は軸が机に当たる軽く乾いた当たり、持ち上がらない音は
 * 軸が机の上で小さく転がって戻る2つの当たりにする。クリアは、火がともる「ぽっ」（1本を高さを変えて鳴らす）と、温かい和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/matchstick_sounds.ts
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
    name: "placed",
    durationMs: 75,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "noise",
        seed: 1,
        atMs: 0,
        decayMs: 1.6,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 1900, q: 0.9 }],
      },
      { kind: "tone", frequencyHz: 1480, atMs: 0, decayMs: 7, gain: 0.34 },
      { kind: "tone", frequencyHz: 2130, atMs: 0, decayMs: 4, gain: 0.1 },
      {
        kind: "tone",
        frequencyHz: 330,
        atMs: 0,
        attackMs: 1.5,
        decayMs: 11,
        gain: 0.18,
      },
    ],
  },
  {
    name: "refused",
    durationMs: 95,
    loudnessDbfs: -41,
    layers: [
      {
        kind: "noise",
        seed: 2,
        atMs: 0,
        decayMs: 2,
        gain: 0.3,
        filters: [{ type: "bandpass", frequencyHz: 900, q: 0.8 }],
      },
      { kind: "tone", frequencyHz: 620, atMs: 0, decayMs: 8, gain: 0.3 },
      { kind: "tone", frequencyHz: 1120, atMs: 0, decayMs: 5, gain: 0.1 },
      {
        kind: "noise",
        seed: 3,
        atMs: 40,
        decayMs: 1.6,
        gain: 0.14,
        filters: [{ type: "bandpass", frequencyHz: 900, q: 0.8 }],
      },
      { kind: "tone", frequencyHz: 560, atMs: 40, decayMs: 8, gain: 0.15 },
    ],
  },
  {
    name: "ignited",
    durationMs: 160,
    loudnessDbfs: -35,
    layers: [
      {
        kind: "noise",
        seed: 4,
        atMs: 0,
        decayMs: 24,
        gain: 0.3,
        filters: [
          { type: "bandpass", frequencyHz: 900, q: 0.8 },
          { type: "lowpass", frequencyHz: 2000, q: 0.7 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 400,
        glide: { toFrequencyHz: 640, timeConstantMs: 18 },
        atMs: 0,
        attackMs: 7,
        decayMs: 28,
        gain: 0.3,
      },
    ],
  },
  {
    name: "clear-chord",
    durationMs: 820,
    loudnessDbfs: -29,
    layers: [
      {
        kind: "tone",
        frequencyHz: 174.61,
        atMs: 0,
        attackMs: 26,
        decayMs: 230,
        gain: 0.24,
      },
      {
        kind: "tone",
        frequencyHz: 261.63,
        atMs: 0,
        attackMs: 22,
        decayMs: 220,
        gain: 0.22,
      },
      {
        kind: "tone",
        frequencyHz: 440,
        atMs: 14,
        attackMs: 20,
        decayMs: 210,
        gain: 0.2,
      },
      {
        kind: "tone",
        frequencyHz: 523.25,
        atMs: 14,
        attackMs: 20,
        decayMs: 200,
        gain: 0.16,
      },
      {
        kind: "tone",
        frequencyHz: 783.99,
        atMs: 28,
        attackMs: 18,
        decayMs: 160,
        gain: 0.1,
      },
    ],
  },
];

await exportRecipeSounds("matchstick", recipes, renderNoiseAndToneInPage);
