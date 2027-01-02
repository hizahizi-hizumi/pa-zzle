/**
 * パイプパズルの効果音（frontend/src/games/pipe-puzzle/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、太い樹脂の水道管と継ぎ手。回す音は、中が空の管が継ぎ手に座る短い「ポコ」にし、回数がいちばん多いので、いちばん
 * 小さくする。固定は留め具がはまる「カチ」、外すのは留め具が浮く軽い音、回らないのは、留まった管に触れたこもった音。
 * 水の音はクリアだけに使う。水滴を高さを変えて並べ、水が行き止まりに届いたところで、管が響く和音を鳴らす。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/pipe_puzzle_sounds.ts
 */

import {
  type NoiseOrToneLayer,
  renderNoiseAndToneInPage,
} from "./sound_synthesis/noise_and_tone";
import {
  exportRecipeSounds,
  measureSlidingRms50,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

const recipes: readonly Recipe<NoiseOrToneLayer>[] = [
  {
    name: "pipe-turned",
    durationMs: 80,
    loudnessDbfs: -42,
    layers: [
      {
        kind: "noise",
        seed: 11,
        atMs: 0,
        decayMs: 4,
        gain: 0.16,
        filters: [{ type: "bandpass", frequencyHz: 1400, q: 0.8 }],
      },
      {
        kind: "tone",
        frequencyHz: 270,
        glide: { toFrequencyHz: 410, timeConstantMs: 9 },
        atMs: 4,
        attackMs: 2,
        decayMs: 16,
        gain: 0.5,
      },
      {
        kind: "tone",
        frequencyHz: 820,
        atMs: 6,
        attackMs: 1.5,
        decayMs: 8,
        gain: 0.12,
      },
    ],
  },
  {
    name: "pipe-locked",
    durationMs: 90,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "noise",
        seed: 21,
        atMs: 0,
        decayMs: 2,
        gain: 0.4,
        filters: [{ type: "bandpass", frequencyHz: 2600, q: 1.2 }],
      },
      {
        kind: "noise",
        seed: 22,
        atMs: 22,
        decayMs: 2.5,
        gain: 0.7,
        filters: [{ type: "bandpass", frequencyHz: 1900, q: 1.1 }],
      },
      { kind: "tone", frequencyHz: 520, atMs: 22, decayMs: 14, gain: 0.4 },
      { kind: "tone", frequencyHz: 1560, atMs: 22, decayMs: 6, gain: 0.14 },
    ],
  },
  {
    name: "pipe-unlocked",
    durationMs: 85,
    loudnessDbfs: -40,
    layers: [
      {
        kind: "noise",
        seed: 31,
        atMs: 0,
        decayMs: 2,
        gain: 0.4,
        filters: [{ type: "bandpass", frequencyHz: 2100, q: 1.1 }],
      },
      {
        kind: "tone",
        frequencyHz: 480,
        glide: { toFrequencyHz: 760, timeConstantMs: 12 },
        atMs: 2,
        attackMs: 2,
        decayMs: 15,
        gain: 0.34,
      },
    ],
  },
  {
    name: "pipe-blocked",
    durationMs: 110,
    loudnessDbfs: -40,
    layers: [
      {
        kind: "noise",
        seed: 41,
        atMs: 0,
        decayMs: 9,
        gain: 0.6,
        filters: [{ type: "lowpass", frequencyHz: 620, q: 0.7 }],
      },
      {
        kind: "tone",
        frequencyHz: 205,
        atMs: 0,
        attackMs: 2,
        decayMs: 16,
        gain: 0.42,
      },
      {
        kind: "tone",
        frequencyHz: 180,
        atMs: 48,
        attackMs: 2,
        decayMs: 12,
        gain: 0.2,
      },
    ],
  },
  {
    name: "water-drop",
    durationMs: 140,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "tone",
        frequencyHz: 587.33,
        glide: { toFrequencyHz: 1174.66, timeConstantMs: 14 },
        atMs: 0,
        attackMs: 3,
        decayMs: 34,
        gain: 0.4,
      },
      {
        kind: "tone",
        frequencyHz: 2349.32,
        atMs: 8,
        attackMs: 3,
        decayMs: 14,
        gain: 0.05,
      },
    ],
  },
  {
    name: "clear-chord",
    durationMs: 800,
    loudnessDbfs: -29,
    layers: [
      {
        kind: "tone",
        frequencyHz: 293.66,
        atMs: 0,
        attackMs: 14,
        decayMs: 230,
        gain: 0.24,
      },
      {
        kind: "tone",
        frequencyHz: 440,
        atMs: 0,
        attackMs: 14,
        decayMs: 220,
        gain: 0.18,
      },
      {
        kind: "tone",
        frequencyHz: 587.33,
        atMs: 10,
        attackMs: 12,
        decayMs: 210,
        gain: 0.17,
      },
      {
        kind: "tone",
        frequencyHz: 739.99,
        atMs: 20,
        attackMs: 12,
        decayMs: 200,
        gain: 0.14,
      },
      // 片方を塞いだ管の響き。基音の3倍の高さを弱く足す。
      {
        kind: "tone",
        frequencyHz: 880.98,
        atMs: 0,
        attackMs: 10,
        decayMs: 90,
        gain: 0.06,
      },
      {
        kind: "tone",
        frequencyHz: 1174.66,
        atMs: 40,
        attackMs: 8,
        decayMs: 170,
        gain: 0.07,
      },
    ],
  },
];

await exportRecipeSounds(
  "pipe-puzzle",
  recipes,
  renderNoiseAndToneInPage,
  measureSlidingRms50,
);
