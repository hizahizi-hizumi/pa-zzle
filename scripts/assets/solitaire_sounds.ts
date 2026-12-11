/**
 * ソリティアの効果音（frontend/src/games/solitaire/assets/sounds/*.flac）を、札の録音を加工して書き出す。
 *
 * 素材は Kenney の Casino Audio 1.1（CC0 1.0）の札の録音。出典と加工の手順は、書き出し先の `KENNEY.CC0.txt` にある。
 * 録音はリポジトリに同梱しないので、次のように取り出して、そのディレクトリを渡す。ffmpeg（6.1）と、
 * 環境の全体インストールの playwright（Chromium）が要る。
 *
 *     mkdir kenney-casino
 *     for name in cardPlace1 cardPlace2 cardSlide1 cardSlide2 cardSlide3 cardSlide5 cardSlide8 cardShove3 cardShuffle; do
 *       curl -fsSL -o "kenney-casino/$name.ogg" \
 *         "https://raw.githubusercontent.com/pigdevstudio/assets/65228c9234b16ae842597b239a6f284ad7ce6a4a/sandbox/audio/cassino_sfx/$name.ogg"
 *     done
 *     bun scripts/assets/solitaire_sounds.ts --kenney kenney-casino
 *
 * 録音は SHA-256 で確かめ、食い違えば書き出さずに止める。音は Chromium の OfflineAudioContext で、録音の一部を切り出して
 * 速さ・フィルター・音量の形を付けて描く。乱数は使わない。
 */

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

const REPOSITORY = path.resolve(import.meta.dirname, "../..");
const SOUND_DIRECTORY = path.join(
  REPOSITORY,
  "frontend/src/games/solitaire/assets/sounds",
);
const SAMPLE_RATE = 48_000;
/** 書き出す音のピークの上限。16bit にしたときに割れない余裕を残す。 */
const PEAK_LIMIT = 0.95;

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

/** 書き出す音。`loudnessDbfs` は 50ms 窓の最大 RMS で、音の役割ごとの既存の音の範囲にそろえる。 */
type Recipe = {
  name: string;
  durationMs: number;
  loudnessDbfs: number;
  layers: readonly Layer[];
};

/** 組札へ運ぶ音。揃った札の山にぴたりと載る、立ち上がりの鋭い明るい音。1局で52回鳴るので2テイクにする。 */
const foundedFilters: readonly Filter[] = [
  { type: "highpass", frequencyHz: 300 },
  { type: "highshelf", frequencyHz: 3500, gainDb: 4 },
];

const recipes: readonly Recipe[] = [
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

/** playwright はリポジトリの依存に無く、環境の全体インストール（NODE_PATH や /opt/node*\/lib/node_modules）から読む。 */
function loadPlaywright(): typeof import("playwright") {
  const globalModuleDirectories = [
    ...(process.env.NODE_PATH ?? "").split(path.delimiter).filter(Boolean),
    ...(existsSync("/opt") ? readdirSync("/opt", { withFileTypes: true }) : [])
      .filter((entry) => entry.isDirectory() && entry.name.startsWith("node"))
      .map((entry) => path.join("/opt", entry.name, "lib", "node_modules")),
  ];
  for (const base of [
    import.meta.url,
    ...globalModuleDirectories.map((directory) => path.join(directory, "_")),
  ]) {
    try {
      return createRequire(base)("playwright");
    } catch {}
  }
  throw new Error(
    "playwright が見つからない。NODE_PATH に playwright のある node_modules を指定する",
  );
}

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

/** Chromium の OfflineAudioContext で、レシピごとの音を描く。返すのは 48kHz・モノラルの f32 の標本を base64 にしたもの。 */
async function renderRecipes(
  recordings: Record<RecordingName, string>,
): Promise<Record<string, Float32Array>> {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const rendered = await page.evaluate(
      async ({ recordings, recipes, sampleRate }) => {
        function toArrayBuffer(base64: string): ArrayBuffer {
          const binary = atob(base64);
          const bytes = new Uint8Array(binary.length);
          for (let index = 0; index < binary.length; index += 1) {
            bytes[index] = binary.charCodeAt(index);
          }
          return bytes.buffer;
        }
        function toBase64(samples: Float32Array): string {
          const bytes = new Uint8Array(samples.buffer);
          let binary = "";
          for (const byte of bytes) {
            binary += String.fromCharCode(byte);
          }
          return btoa(binary);
        }
        const decoder = new OfflineAudioContext(1, 1, sampleRate);
        const buffers = new Map<string, AudioBuffer>();
        for (const [name, base64] of Object.entries(recordings)) {
          buffers.set(
            name,
            await decoder.decodeAudioData(toArrayBuffer(base64)),
          );
        }
        const result: Record<string, string> = {};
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
              envelope.gain.setTargetAtTime(
                0,
                at + 0.002,
                layer.decayMs / 1000,
              );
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
          result[recipe.name] = toBase64(buffer.getChannelData(0).slice());
        }
        return result;
      },
      { recordings, recipes, sampleRate: SAMPLE_RATE },
    );
    return Object.fromEntries(
      Object.entries(rendered).map(([name, base64]) => {
        const bytes = Buffer.from(base64, "base64");
        return [
          name,
          new Float32Array(
            bytes.buffer.slice(
              bytes.byteOffset,
              bytes.byteOffset + bytes.byteLength,
            ),
          ),
        ];
      }),
    );
  } finally {
    await browser.close();
  }
}

/** 50ms 窓の最大 RMS（dBFS）。窓は 12.5ms ずつずらす。 */
function measureLoudness(samples: Float32Array): number {
  const window = Math.round(0.05 * SAMPLE_RATE);
  const step = Math.round(window / 4);
  let maxPower = 0;
  for (
    let start = 0;
    start < Math.max(1, samples.length - window);
    start += step
  ) {
    let power = 0;
    const end = Math.min(samples.length, start + window);
    for (let index = start; index < end; index += 1) {
      power += samples[index]! ** 2;
    }
    maxPower = Math.max(maxPower, power / window);
  }
  return 10 * Math.log10(maxPower + 1e-15);
}

/** 大きさを 50ms 窓の最大 RMS で `loudnessDbfs` にそろえる。 */
function normalize(samples: Float32Array, loudnessDbfs: number): Float32Array {
  const scale = 10 ** ((loudnessDbfs - measureLoudness(samples)) / 20);
  return samples.map((sample) => sample * scale);
}

/** FLAC のメタデータから PADDING のブロックを外す。ffmpeg の FLAC は 8KB の PADDING を書くため。 */
function withoutPadding(flac: Buffer): Buffer {
  let position = 4;
  const blocks: Buffer[] = [];
  while (true) {
    const header = flac[position]!;
    const length = flac.readUIntBE(position + 1, 3);
    if ((header & 0x7f) !== 1) {
      blocks.push(Buffer.from(flac.subarray(position, position + 4 + length)));
    }
    position += 4 + length;
    if (header & 0x80) {
      break;
    }
  }
  for (const block of blocks) {
    block[0] = block[0]! & 0x7f;
  }
  const last = blocks.at(-1)!;
  last[0] = last[0]! | 0x80;
  return Buffer.concat([
    flac.subarray(0, 4),
    ...blocks,
    flac.subarray(position),
  ]);
}

/** 16bit の FLAC にする。STREAMINFO に長さと MD5 を書き戻せるよう、ffmpeg にはパイプではなくファイルへ書かせる。 */
function writeFlac(file: string, samples: Float32Array): void {
  const peak = samples.reduce(
    (max, sample) => Math.max(max, Math.abs(sample)),
    0,
  );
  if (peak >= PEAK_LIMIT) {
    throw new Error(`ピークが大きすぎる: ${path.basename(file)}`);
  }
  const work = mkdtempSync(path.join(tmpdir(), "solitaire-sounds-"));
  try {
    const raw = path.join(work, "samples.f32");
    writeFileSync(raw, Buffer.from(samples.buffer));
    const result = spawnSync(
      "ffmpeg",
      [
        "-nostdin",
        "-v",
        "error",
        "-y",
        "-f",
        "f32le",
        "-ar",
        String(SAMPLE_RATE),
        "-ac",
        "1",
        "-i",
        raw,
        "-c:a",
        "flac",
        "-sample_fmt",
        "s16",
        "-map_metadata",
        "-1",
        "-bitexact",
        file,
      ],
      { stdio: "inherit" },
    );
    if (result.status !== 0) {
      throw new Error(`ffmpeg が失敗した: ${path.basename(file)}`);
    }
    writeFileSync(file, withoutPadding(readFileSync(file)));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      kenney: { type: "string" },
      output: { type: "string", default: SOUND_DIRECTORY },
    },
  });
  if (values.kenney === undefined) {
    throw new Error("--kenney に Casino Audio の札の録音のディレクトリを渡す");
  }
  const rendered = await renderRecipes(readRecordings(values.kenney));
  for (const recipe of recipes) {
    const samples = normalize(rendered[recipe.name]!, recipe.loudnessDbfs);
    const file = path.join(values.output, `${recipe.name}.flac`);
    writeFlac(file, samples);
    console.log(
      `${recipe.name}.flac ${readFileSync(file).byteLength}B ${measureLoudness(samples).toFixed(1)}dBFS`,
    );
  }
}

await main();
