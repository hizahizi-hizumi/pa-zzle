/** 札の録音から効果音を作る。 再生成手順: docs/開発/素材再生成.md */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { withChromiumPage } from "./chromium_page";
import { gameSoundDirectory } from "./sound_synthesis/game_sound_directory";
import { type Recipe, writeRecipeSound } from "./sound_synthesis/recipe_sounds";
import { SAMPLE_RATE } from "./sound_synthesis/sample_rate";

const RECORDINGS = {
  cardPlace1:
    "d8f26c33a665dcbdcc6f632f6050bc9dd548feb0d4942d4547615926d3926810",
  cardPlace2:
    "903d5050718595e87864dd755643b476ab1a5533080dcc2dddc72570d33ba9f8",
  cardSlide1:
    "006cf9822d15d7063f8899e56041f41646df30adb6fbd8b974ee5d5420012690",
  cardSlide2:
    "e674a1679ec87b507047fe012d068ad2c412125f56186f0e732684705c2a6888",
  cardSlide3:
    "af2ab62656cb3df73316ce5771b8ee1111a840962b21607e3202151e7413c52c",
  cardSlide5:
    "8638ab0c17f029aded0e27a4f9b9bb9f8c621b19a6e9975e855cb40ea63e2201",
  cardSlide8:
    "95d9aa26f8c63af9934f27a8e3b7e9b583f177640f0bbd6982f12dba52b9ae6b",
  cardShove3:
    "399520d483a1466fcaa850b9c407b4edbd5c7f0cbdf17e84dea12e9636326d0d",
  cardShuffle:
    "96c84883a30845ede723a4cf2e8369e9837e7dd4e0d4eb0212b0a7ed21b0f544",
} as const;

type RecordingName = keyof typeof RECORDINGS;

type Filter = {
  type: "lowpass" | "highpass" | "bandpass" | "highshelf" | "lowshelf";
  frequencyHz: number;
  q?: number;
  gainDb?: number;
};

/**
 * 音に重ねる層。
 * - `recording`: 録音の `startMs` から `durationMs` を切り出し、`atMs` から鳴らす。`playbackRate` で速さと高さを変える。
 * - `tone`: 札がしなって鳴る短い響き。`decayMs` で 1/e まで減る正弦波。
 */
type Layer =
  | {
      kind: "recording";
      recording: RecordingName;
      startMs: number;
      durationMs: number;
      atMs?: number;
      playbackRate?: number;
      gain?: number;
      fadeInMs?: number;
      fadeOutMs: number;
      filters?: readonly Filter[];
    }
  | {
      kind: "tone";
      frequencyHz: number;
      atMs: number;
      decayMs: number;
      gain: number;
    };

/** 組札へ運ぶ音の連続回数が多いため2テイクにする（ソリティア音調査.md）。 */
const foundedFilters: readonly Filter[] = [
  { type: "highpass", frequencyHz: 300 },
  { type: "highshelf", frequencyHz: 3500, gainDb: 4 },
];

const recipes: readonly Recipe<Layer>[] = [
  {
    // 重なった列に札を軽く置く、柔らかい音。
    name: "card-placed",
    durationMs: 75,
    loudnessDbfs: -38,
    layers: [
      {
        kind: "recording",
        recording: "cardPlace1",
        startMs: 152,
        durationMs: 75,
        fadeInMs: 3,
        fadeOutMs: 35,
        filters: [
          { type: "highpass", frequencyHz: 120 },
          { type: "lowpass", frequencyHz: 5200, q: 0.7 },
        ],
      },
    ],
  },
  {
    name: "card-founded-1",
    durationMs: 75,
    loudnessDbfs: -40,
    layers: [
      {
        kind: "recording",
        recording: "cardSlide1",
        startMs: 144,
        durationMs: 75,
        fadeInMs: 2,
        fadeOutMs: 30,
        filters: foundedFilters,
      },
    ],
  },
  {
    name: "card-founded-2",
    durationMs: 75,
    loudnessDbfs: -40,
    layers: [
      {
        kind: "recording",
        recording: "cardSlide3",
        startMs: 68,
        durationMs: 75,
        fadeInMs: 2,
        fadeOutMs: 30,
        filters: foundedFilters,
      },
    ],
  },
  {
    // 山札をめくる。6つの中でいちばん小さく短い、軽い紙の音。
    name: "card-drawn",
    durationMs: 55,
    loudnessDbfs: -43,
    layers: [
      {
        kind: "recording",
        recording: "cardSlide5",
        startMs: 105,
        durationMs: 55,
        fadeInMs: 3,
        fadeOutMs: 25,
        filters: [
          { type: "highpass", frequencyHz: 1200 },
          { type: "lowpass", frequencyHz: 9000 },
        ],
      },
    ],
  },
  {
    // 捨て札の束を山札へ返す。めくるより少し長く低い束の音。
    name: "stock-recycled",
    durationMs: 175,
    loudnessDbfs: -37,
    layers: [
      {
        kind: "recording",
        recording: "cardShove3",
        startMs: 112,
        durationMs: 148,
        playbackRate: 0.85,
        fadeInMs: 4,
        fadeOutMs: 70,
        filters: [{ type: "lowpass", frequencyHz: 4200, q: 0.7 }],
      },
    ],
  },
  {
    // 2枚以上をまとめて動かすときに、置く音の前に重ねる、束がずれて擦れる小さな層。
    name: "cards-slid",
    durationMs: 110,
    loudnessDbfs: -46,
    layers: [
      {
        kind: "recording",
        recording: "cardSlide8",
        startMs: 90,
        durationMs: 110,
        fadeInMs: 25,
        fadeOutMs: 45,
        filters: [{ type: "bandpass", frequencyHz: 3500, q: 0.8 }],
      },
    ],
  },
  {
    // 置けない山へ札が当たって戻る。高い音を落とした、鈍い小さな当たり2回。責めない短い音にする。
    name: "placement-rejected",
    durationMs: 125,
    loudnessDbfs: -40,
    layers: [
      {
        kind: "recording",
        recording: "cardPlace2",
        startMs: 140,
        durationMs: 125,
        fadeInMs: 3,
        fadeOutMs: 45,
        filters: [
          { type: "highpass", frequencyHz: 150 },
          { type: "lowpass", frequencyHz: 1600, q: 0.7 },
        ],
      },
    ],
  },
  {
    // クリアで組札が順に照るたびに、高さを変えて鳴らす。K が揃う、札をはじく音。
    name: "clear-chime",
    durationMs: 160,
    loudnessDbfs: -36,
    layers: [
      {
        kind: "recording",
        recording: "cardSlide2",
        startMs: 52,
        durationMs: 90,
        fadeInMs: 2,
        fadeOutMs: 40,
        filters: [
          { type: "highpass", frequencyHz: 400 },
          { type: "highshelf", frequencyHz: 4000, gainDb: 3 },
        ],
      },
      { kind: "tone", frequencyHz: 1760, atMs: 10, decayMs: 45, gain: 0.22 },
    ],
  },
  {
    // クリアの仕上げ。揃えた束を卓に置いて整える音。
    name: "clear-finish",
    durationMs: 290,
    loudnessDbfs: -29,
    layers: [
      {
        kind: "recording",
        recording: "cardShuffle",
        startMs: 2725,
        durationMs: 290,
        fadeInMs: 10,
        fadeOutMs: 90,
        filters: [{ type: "lowpass", frequencyHz: 7000, q: 0.7 }],
      },
    ],
  },
];

function readRecordings(directory: string): Record<RecordingName, string> {
  const entries = Object.entries(RECORDINGS).map(([name, digest]) => {
    const bytes = readFileSync(path.join(directory, `${name}.ogg`));
    if (createHash("sha256").update(bytes).digest("hex") !== digest) {
      throw new Error(
        `録音が Casino Audio 1.1 のものと違う: ${name}.ogg（SHA-256 が食い違う）`,
      );
    }
    return [name, bytes.toString("base64")];
  });
  return Object.fromEntries(entries) as Record<RecordingName, string>;
}

async function renderInPage({
  recordings,
  recipes,
  sampleRate,
}: {
  recordings: Record<RecordingName, string>;
  recipes: readonly Recipe<Layer>[];
  sampleRate: number;
}): Promise<Record<string, number[]>> {
  function toArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes.buffer;
  }
  const decoder = new OfflineAudioContext(1, 1, sampleRate);
  const buffers = new Map<string, AudioBuffer>();
  for (const [name, base64] of Object.entries(recordings)) {
    buffers.set(name, await decoder.decodeAudioData(toArrayBuffer(base64)));
  }
  const rendered: Record<string, number[]> = {};
  for (const recipe of recipes) {
    const length = Math.round((recipe.durationMs / 1000) * sampleRate);
    const context = new OfflineAudioContext(1, length, sampleRate);
    for (const layer of recipe.layers) {
      const envelope = context.createGain();
      envelope.connect(context.destination);
      if (layer.kind === "tone") {
        const oscillator = context.createOscillator();
        oscillator.frequency.value = layer.frequencyHz;
        const at = layer.atMs / 1000;
        envelope.gain.setValueAtTime(0, 0);
        envelope.gain.setValueAtTime(0, at);
        envelope.gain.linearRampToValueAtTime(layer.gain, at + 0.002);
        envelope.gain.setTargetAtTime(0, at + 0.002, layer.decayMs / 1000);
        oscillator.connect(envelope);
        oscillator.start(at);
        continue;
      }
      const source = context.createBufferSource();
      source.buffer = buffers.get(layer.recording) ?? null;
      const rate = layer.playbackRate ?? 1;
      source.playbackRate.value = rate;
      let output: AudioNode = source;
      for (const filter of layer.filters ?? []) {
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
      const at = (layer.atMs ?? 0) / 1000;
      const played = layer.durationMs / 1000 / rate;
      const gain = layer.gain ?? 1;
      const fadeIn = (layer.fadeInMs ?? 0) / 1000;
      const fadeOut = layer.fadeOutMs / 1000;
      envelope.gain.setValueAtTime(fadeIn > 0 ? 0 : gain, at);
      envelope.gain.linearRampToValueAtTime(gain, at + fadeIn);
      envelope.gain.setValueAtTime(gain, at + played - fadeOut);
      envelope.gain.linearRampToValueAtTime(0, at + played);
      source.start(at, layer.startMs / 1000, layer.durationMs / 1000);
    }
    const buffer = await context.startRendering();
    rendered[recipe.name] = Array.from(buffer.getChannelData(0));
  }
  return rendered;
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      kenney: { type: "string" },
      output: { type: "string", default: gameSoundDirectory("solitaire") },
    },
  });
  if (values.kenney === undefined) {
    throw new Error("--kenney に Casino Audio の札の録音のディレクトリを渡す");
  }
  const recordings = readRecordings(values.kenney);
  const rendered = await withChromiumPage((page) =>
    page.evaluate(renderInPage, {
      recordings,
      recipes,
      sampleRate: SAMPLE_RATE,
    }),
  );
  for (const recipe of recipes) {
    writeRecipeSound(
      values.output,
      recipe,
      Float32Array.from(rendered[recipe.name]!),
    );
  }
}

await main();
