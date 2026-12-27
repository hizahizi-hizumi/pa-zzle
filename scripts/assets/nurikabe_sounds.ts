/** ぬりかべの効果音を合成する。 再生成手順: docs/開発/素材再生成.md */

import path from "node:path";
import { parseArgs } from "node:util";
import { withChromiumPage } from "./chromium_page";
import { writeFlac } from "./sound_synthesis/flac";
import { gameSoundDirectory } from "./sound_synthesis/game_sound_directory";
import {
  measureSteppedRms50,
  type Recipe,
} from "./sound_synthesis/recipe_sounds";
import { SAMPLE_RATE } from "./sound_synthesis/sample_rate";

/** 波形が途中で切れて鳴る音を避けるため、最後を 0 へ下げる。 */
const TAIL_FADE_MS = 4;

type Filter = {
  type: "lowpass" | "highpass" | "bandpass" | "peaking";
  frequencyHz: number;
  q?: number;
  gainDb?: number;
};

/** `decayMs` は音量が 1/e まで減る長さ。 */
type Layer =
  | {
      kind: "noise";
      seed: number;
      atMs: number;
      attackMs: number;
      decayMs: number;
      gain: number;
      filters: readonly Filter[];
    }
  | {
      kind: "tone";
      frequencyHz: number;
      endFrequencyHz?: number;
      glideMs?: number;
      atMs: number;
      attackMs: number;
      decayMs: number;
      gain: number;
    };

/** こてで壁土を伸ばす、湿って滑らかな短い「すっ」。 */
function createSeaPaintedLayers(seed: number, centerHz: number): Layer[] {
  return [
    {
      kind: "noise",
      seed,
      atMs: 0,
      attackMs: 16,
      decayMs: 22,
      gain: 0.7,
      filters: [
        { type: "bandpass", frequencyHz: centerHz, q: 0.7 },
        { type: "lowpass", frequencyHz: 3600 },
      ],
    },
    {
      // こてが壁土を押す、低い手応え。
      kind: "noise",
      seed: seed + 1,
      atMs: 0,
      attackMs: 5,
      decayMs: 16,
      gain: 0.6,
      filters: [{ type: "bandpass", frequencyHz: 340, q: 0.9 }],
    },
  ];
}

const recipes: readonly Recipe<Layer>[] = [
  // 1問で60回を超えて鳴り、なぞると続けて鳴るので、2つのテイクを交互に鳴らす。
  {
    name: "sea-painted-1",
    durationMs: 90,
    loudnessDbfs: -42,
    layers: createSeaPaintedLayers(11, 1500),
  },
  {
    name: "sea-painted-2",
    durationMs: 90,
    loudnessDbfs: -42,
    layers: createSeaPaintedLayers(23, 1800),
  },
  {
    // 庭の印を付ける、小さく丸い「ぽ」。
    name: "island-marked",
    durationMs: 60,
    loudnessDbfs: -43,
    layers: [
      {
        kind: "tone",
        frequencyHz: 560,
        endFrequencyHz: 860,
        glideMs: 14,
        atMs: 0,
        attackMs: 2,
        decayMs: 11,
        gain: 0.5,
      },
      {
        kind: "noise",
        seed: 37,
        atMs: 0,
        attackMs: 1,
        decayMs: 5,
        gain: 0.2,
        filters: [{ type: "bandpass", frequencyHz: 1900, q: 1 }],
      },
    ],
  },
  {
    // 空白に戻す、こもった短いこすれ。
    name: "emptied",
    durationMs: 80,
    loudnessDbfs: -43,
    layers: [
      {
        kind: "noise",
        seed: 53,
        atMs: 0,
        attackMs: 14,
        decayMs: 18,
        gain: 0.7,
        filters: [
          { type: "bandpass", frequencyHz: 1300, q: 0.6 },
          { type: "lowpass", frequencyHz: 2200 },
        ],
      },
    ],
  },
  {
    // 石にこての柄が当たるような、鈍く短い「こつ」。責めないよう、低く丸くする。
    name: "clue-rejected",
    durationMs: 120,
    loudnessDbfs: -41,
    layers: [
      {
        kind: "noise",
        seed: 71,
        atMs: 0,
        attackMs: 0.5,
        decayMs: 4,
        gain: 0.3,
        filters: [
          { type: "bandpass", frequencyHz: 1700, q: 1.2 },
          { type: "lowpass", frequencyHz: 3000 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 312,
        atMs: 0,
        attackMs: 1,
        decayMs: 24,
        gain: 0.55,
      },
      {
        kind: "tone",
        frequencyHz: 742,
        atMs: 0,
        attackMs: 1,
        decayMs: 10,
        gain: 0.25,
      },
    ],
  },
  {
    // 石を軽く打つ、澄んだ「きん」。段ごとに高さを上げて鳴らすので、基の高さは低めに置く。
    name: "cleared-step",
    durationMs: 300,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "tone",
        frequencyHz: 392,
        atMs: 0,
        attackMs: 2,
        decayMs: 85,
        gain: 0.6,
      },
      {
        kind: "tone",
        frequencyHz: 1080,
        atMs: 0,
        attackMs: 1.5,
        decayMs: 38,
        gain: 0.16,
      },
      {
        kind: "noise",
        seed: 89,
        atMs: 0,
        attackMs: 1,
        decayMs: 5,
        gain: 0.1,
        filters: [{ type: "bandpass", frequencyHz: 2400, q: 1 }],
      },
    ],
  },
  {
    // 竹を打つ「こん」に、静かな響き（ハ長調の三和音）を重ねる。
    name: "cleared-finish",
    durationMs: 1000,
    loudnessDbfs: -28,
    layers: [
      {
        kind: "noise",
        seed: 97,
        atMs: 0,
        attackMs: 1,
        decayMs: 8,
        gain: 0.35,
        filters: [
          { type: "bandpass", frequencyHz: 900, q: 1 },
          { type: "lowpass", frequencyHz: 2600 },
        ],
      },
      {
        kind: "tone",
        frequencyHz: 420,
        endFrequencyHz: 392,
        glideMs: 20,
        atMs: 0,
        attackMs: 1.5,
        decayMs: 48,
        gain: 0.6,
      },
      {
        kind: "tone",
        frequencyHz: 905,
        atMs: 0,
        attackMs: 1,
        decayMs: 16,
        gain: 0.22,
      },
      {
        kind: "tone",
        frequencyHz: 523.25,
        atMs: 60,
        attackMs: 14,
        decayMs: 270,
        gain: 0.28,
      },
      {
        kind: "tone",
        frequencyHz: 659.25,
        atMs: 95,
        attackMs: 14,
        decayMs: 250,
        gain: 0.22,
      },
      {
        kind: "tone",
        frequencyHz: 783.99,
        atMs: 130,
        attackMs: 14,
        decayMs: 230,
        gain: 0.18,
      },
      {
        kind: "tone",
        frequencyHz: 1046.5,
        atMs: 165,
        attackMs: 14,
        decayMs: 190,
        gain: 0.09,
      },
    ],
  },
];

/** ページの中へ文字列にして渡すので、関数の外の名前を参照できない。 */
async function renderInPage({
  recipe,
  sampleRate,
}: {
  recipe: Recipe<Layer>;
  sampleRate: number;
}): Promise<number[]> {
  // 種を固定した mulberry32。
  function createNoise(seed: number, length: number) {
    let state = seed >>> 0;
    const samples = new Float32Array(length);
    for (let index = 0; index < length; index += 1) {
      state = (state + 0x6d2b79f5) >>> 0;
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      samples[index] = (((value ^ (value >>> 14)) >>> 0) / 2 ** 32) * 2 - 1;
    }
    return samples;
  }
  const length = Math.round((recipe.durationMs / 1000) * sampleRate);
  const context = new OfflineAudioContext(1, length, sampleRate);
  for (const layer of recipe.layers) {
    const envelope = context.createGain();
    envelope.connect(context.destination);
    const at = layer.atMs / 1000;
    const attack = layer.attackMs / 1000;
    envelope.gain.setValueAtTime(0, 0);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(layer.gain, at + attack);
    envelope.gain.setTargetAtTime(0, at + attack, layer.decayMs / 1000);
    if (layer.kind === "tone") {
      const oscillator = context.createOscillator();
      oscillator.frequency.setValueAtTime(layer.frequencyHz, at);
      if (layer.endFrequencyHz !== undefined) {
        oscillator.frequency.exponentialRampToValueAtTime(
          layer.endFrequencyHz,
          at + (layer.glideMs ?? 0) / 1000,
        );
      }
      oscillator.connect(envelope);
      oscillator.start(at);
      continue;
    }
    const buffer = context.createBuffer(1, length, sampleRate);
    buffer.copyToChannel(createNoise(layer.seed, length), 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    let output: AudioNode = source;
    for (const filter of layer.filters) {
      const biquad = context.createBiquadFilter();
      biquad.type = filter.type;
      biquad.frequency.value = filter.frequencyHz;
      if (filter.q !== undefined) {
        biquad.Q.value = filter.q;
      }
      if (filter.gainDb !== undefined) {
        biquad.gain.value = filter.gainDb;
      }
      output.connect(biquad);
      output = biquad;
    }
    output.connect(envelope);
    source.start(at);
  }
  const buffer = await context.startRendering();
  return Array.from(buffer.getChannelData(0));
}

function normalizeAndFadeTail(
  samples: Float32Array,
  loudnessDbfs: number,
): Float32Array {
  const scale = 10 ** ((loudnessDbfs - measureSteppedRms50(samples)) / 20);
  const fadeLength = Math.round((TAIL_FADE_MS / 1000) * SAMPLE_RATE);
  return samples.map((sample, index) => {
    const remaining = samples.length - 1 - index;
    const fade = remaining < fadeLength ? remaining / fadeLength : 1;
    return sample * scale * fade;
  });
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      output: { type: "string", default: gameSoundDirectory("nurikabe") },
    },
  });
  await withChromiumPage(async (page) => {
    for (const recipe of recipes) {
      const rendered = await page.evaluate(renderInPage, {
        recipe,
        sampleRate: SAMPLE_RATE,
      });
      const samples = normalizeAndFadeTail(
        Float32Array.from(rendered),
        recipe.loudnessDbfs,
      );
      const bytes = writeFlac(
        path.join(values.output, `${recipe.name}.flac`),
        samples,
        ["-map_metadata", "-1", "-bitexact"],
      );
      console.log(
        `${recipe.name}.flac ${bytes}B ${measureSteppedRms50(samples).toFixed(1)}dBFS`,
      );
    }
  });
}

await main();
