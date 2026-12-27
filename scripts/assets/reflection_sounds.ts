/**
 * ミラーパズルの効果音（frontend/src/games/reflection/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、盤に置くガラスの鏡。ピースを置く音は、盤に当たる小さな打音にガラスの短い響きを添える。
 * クリアは、盤に光が通る澄んだ合図（1本を高さを変えて鳴らす）と、すべての光が通ったことを返す和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/reflection_sounds.ts
 */

import {
  type NoiseOrToneLayer,
  renderNoiseAndToneInPage,
} from "./sound_synthesis/noise_and_tone";
import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";

const chordFrequencies = [587.33, 739.99, 880, 1174.66] as const;

const recipes: readonly Recipe<NoiseOrToneLayer>[] = [
  {
    name: "piece-placed",
    durationMs: 130,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "noise",
        seed: 11,
        atMs: 0,
        decayMs: 2,
        gain: 0.5,
        filters: [{ type: "bandpass", frequencyHz: 3200, q: 1.1 }],
      },
      { kind: "tone", frequencyHz: 220, atMs: 0, decayMs: 13, gain: 0.45 },
      {
        kind: "tone",
        frequencyHz: 1760,
        atMs: 1,
        attackMs: 1.5,
        decayMs: 20,
        gain: 0.16,
      },
      {
        kind: "tone",
        frequencyHz: 4180,
        atMs: 1,
        attackMs: 1,
        decayMs: 12,
        gain: 0.07,
      },
    ],
  },
  {
    name: "cleared-beam",
    durationMs: 280,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "tone",
        frequencyHz: 1174.66,
        atMs: 0,
        attackMs: 12,
        decayMs: 70,
        gain: 0.36,
      },
      {
        kind: "tone",
        frequencyHz: 2349.32,
        atMs: 0,
        attackMs: 8,
        decayMs: 42,
        gain: 0.12,
      },
      {
        kind: "tone",
        frequencyHz: 3240,
        atMs: 0,
        attackMs: 4,
        decayMs: 18,
        gain: 0.04,
      },
    ],
  },
  {
    name: "cleared-chord",
    durationMs: 700,
    loudnessDbfs: -28.5,
    layers: [
      {
        kind: "tone",
        frequencyHz: 293.66,
        atMs: 0,
        attackMs: 20,
        decayMs: 220,
        gain: 0.22,
      },
      ...chordFrequencies.map(
        (frequencyHz, index): NoiseOrToneLayer => ({
          kind: "tone",
          frequencyHz,
          atMs: index * 16,
          attackMs: 15,
          decayMs: 250 - index * 25,
          gain: 0.2,
        }),
      ),
    ],
  },
];

await exportRecipeSounds("reflection", recipes, renderNoiseAndToneInPage);
