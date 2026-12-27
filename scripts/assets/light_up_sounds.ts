/**
 * 美術館の効果音（frontend/src/games/light-up/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、机に広げた展示室の図面。カメラを置く音は紙越しに机へ当たる小さな駒の音に、レンズの合う短い響きを添える。
 * 印は鉛筆で × を2画で書く擦れ、空白に戻す音は駒を紙から持ち上げるこもった音にする。
 * クリアは、カメラのランプが段ごとに点く澄んだ合図（1本を高さを変えて鳴らす）と、全部の床が映ったことを返す和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/light_up_sounds.ts
 */

import {
  type NoiseOrToneLayer,
  renderNoiseAndToneInPage,
} from "./sound_synthesis/noise_and_tone";
import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

const chordFrequencies = [523.25, 659.25, 783.99, 1046.5] as const;

const recipes: readonly Recipe<NoiseOrToneLayer>[] = [
  {
    name: "bulb-lit",
    durationMs: 120,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "noise",
        seed: 11,
        atMs: 0,
        decayMs: 3,
        gain: 0.7,
        filters: [{ type: "bandpass", frequencyHz: 1500, q: 0.9 }],
      },
      { kind: "tone", frequencyHz: 196, atMs: 0, decayMs: 14, gain: 0.5 },
      {
        kind: "noise",
        seed: 12,
        atMs: 26,
        decayMs: 1.8,
        gain: 0.35,
        filters: [{ type: "bandpass", frequencyHz: 4200, q: 1.6 }],
      },
      {
        kind: "tone",
        frequencyHz: 1174.66,
        atMs: 28,
        attackMs: 3,
        decayMs: 22,
        gain: 0.13,
      },
    ],
  },
  {
    name: "mark-placed",
    durationMs: 60,
    loudnessDbfs: -44,
    layers: [
      {
        kind: "noise",
        seed: 21,
        atMs: 0,
        decayMs: 6,
        gain: 0.6,
        filters: [{ type: "bandpass", frequencyHz: 3000, q: 1.2 }],
      },
      {
        kind: "noise",
        seed: 22,
        atMs: 24,
        decayMs: 7,
        gain: 0.7,
        filters: [{ type: "bandpass", frequencyHz: 2500, q: 1.2 }],
      },
    ],
  },
  {
    name: "emptied",
    durationMs: 75,
    loudnessDbfs: -40,
    layers: [
      {
        kind: "noise",
        seed: 31,
        atMs: 0,
        decayMs: 7,
        gain: 0.6,
        filters: [
          { type: "highpass", frequencyHz: 300 },
          { type: "lowpass", frequencyHz: 1400, q: 0.7 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 246.94,
        atMs: 2,
        attackMs: 4,
        decayMs: 16,
        gain: 0.2,
      },
    ],
  },
  {
    name: "clear-step",
    durationMs: 280,
    loudnessDbfs: -35,
    layers: [
      {
        kind: "noise",
        seed: 41,
        atMs: 0,
        decayMs: 1.8,
        gain: 0.25,
        filters: [{ type: "bandpass", frequencyHz: 3600, q: 1.4 }],
      },
      {
        kind: "tone",
        frequencyHz: 1046.5,
        atMs: 4,
        attackMs: 6,
        decayMs: 70,
        gain: 0.4,
      },
      {
        kind: "tone",
        frequencyHz: 1567.98,
        atMs: 4,
        attackMs: 6,
        decayMs: 45,
        gain: 0.14,
      },
    ],
  },
  {
    name: "clear-chord",
    durationMs: 800,
    loudnessDbfs: -28,
    layers: [
      {
        kind: "tone",
        frequencyHz: 261.63,
        atMs: 0,
        attackMs: 20,
        decayMs: 260,
        gain: 0.22,
      },
      ...chordFrequencies.map(
        (frequencyHz, index): NoiseOrToneLayer => ({
          kind: "tone",
          frequencyHz,
          atMs: index * 18,
          attackMs: 15,
          decayMs: 300 - index * 30,
          gain: 0.2,
        }),
      ),
    ],
  },
];

await exportRecipeSounds("light-up", recipes, renderNoiseAndToneInPage);
