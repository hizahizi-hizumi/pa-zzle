/**
 * メイク24の効果音（frontend/src/games/make-24/assets/sounds/*.flac）を合成して書き出す。
 *
 * 素材は、白い地に置いた字。金属や木を思わせる響きは使わず、輪郭の丸い澄んだ音を主にして作る。
 * 式に入れられない音は、字が左右に振れるのに合わせた、低くやわらかい2音にする。
 * クリアは、「= 24」が大きくなるのに合わせて高さが上がる音と、大きくなり切った所で開く和音。
 *
 * 録音は使わず、Chromium の OfflineAudioContext で、種を固定した雑音と減衰する正弦波を重ねて描く。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     bun scripts/assets/make-24_sounds.ts
 */

import {
  type NoiseOrToneLayer,
  renderNoiseAndToneInPage,
} from "./sound_synthesis/noise_and_tone";
import {
  exportRecipeSounds,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";
import { SAMPLE_RATE } from "./sound_synthesis/sample_rate";

/** 丸い音の倍音。整数倍だけを薄く重ね、上の倍音ほど先に消して濁らせない。 */
const roundPartials = [
  { ratio: 1, gain: 1, decayRatio: 1 },
  { ratio: 2, gain: 0.18, decayRatio: 0.5 },
  { ratio: 3, gain: 0.05, decayRatio: 0.25 },
] as const;

type RoundTone = Omit<Extract<NoiseOrToneLayer, { kind: "tone" }>, "kind">;

function createRoundTone({
  frequencyHz,
  glide,
  decayMs,
  gain,
  ...timing
}: RoundTone): NoiseOrToneLayer[] {
  return roundPartials.map((partial) => ({
    ...timing,
    kind: "tone",
    frequencyHz: frequencyHz * partial.ratio,
    glide: glide && {
      ...glide,
      toFrequencyHz: glide.toFrequencyHz * partial.ratio,
    },
    decayMs: decayMs * partial.decayRatio,
    gain: gain * partial.gain,
  }));
}

/** 結果の報酬の音と同じハ長調。 */
const pitches = {
  a4: 440,
  c5: 523.25,
  g5: 783.99,
  c6: 1046.5,
  e6: 1318.51,
} as const;

const recipes: readonly Recipe<NoiseOrToneLayer>[] = [
  {
    name: "repelled",
    durationMs: 180,
    loudnessDbfs: -39,
    layers: [
      {
        kind: "noise",
        seed: 21,
        atMs: 0,
        decayMs: 4,
        gain: 0.2,
        filters: [{ type: "lowpass", frequencyHz: 1200 }],
      },
      ...createRoundTone({
        frequencyHz: pitches.c5,
        atMs: 0,
        attackMs: 3,
        decayMs: 16,
        gain: 0.45,
      }),
      // 式が反対側へ振れ切る時に鳴らす。
      ...createRoundTone({
        frequencyHz: pitches.a4,
        atMs: 100,
        attackMs: 3,
        decayMs: 16,
        gain: 0.3,
      }),
    ],
  },
  {
    name: "cleared-rise",
    durationMs: 300,
    loudnessDbfs: -35,
    layers: createRoundTone({
      frequencyHz: pitches.c5,
      // 「= 24」の拡大（450ms の ease-celebrate）と同じ速さで上がり切る。
      glide: { toFrequencyHz: pitches.g5, timeConstantMs: 76 },
      atMs: 0,
      attackMs: 40,
      decayMs: 80,
      gain: 0.4,
    }),
  },
  {
    name: "cleared-chord",
    durationMs: 800,
    loudnessDbfs: -29,
    layers: [pitches.c5, pitches.g5, pitches.c6, pitches.e6].flatMap(
      (frequencyHz, index) =>
        createRoundTone({
          frequencyHz,
          atMs: index * 14,
          attackMs: 8,
          decayMs: 230 - index * 25,
          gain: 0.25 - index * 0.035,
        }),
    ),
  },
];

/** 50ms の窓を1標本ずつ動かした RMS の最大（dBFS）。50ms 以下の音は全体の RMS にする。 */
function measureLoudness(samples: Float32Array): number {
  const window = Math.min(samples.length, Math.round(0.05 * SAMPLE_RATE));
  let power = 0;
  let maxPower = 0;
  for (const [index, sample] of samples.entries()) {
    power += sample ** 2 - (samples[index - window] ?? 0) ** 2;
    if (index >= window - 1) {
      maxPower = Math.max(maxPower, power / window);
    }
  }
  return 10 * Math.log10(maxPower + 1e-15);
}

await exportRecipeSounds(
  "make-24",
  recipes,
  renderNoiseAndToneInPage,
  measureLoudness,
);
