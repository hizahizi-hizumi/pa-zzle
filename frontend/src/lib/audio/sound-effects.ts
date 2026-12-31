import {
  canPlayAudio,
  decodeAudioFile,
  getAudioContext,
  getAudioOutput,
  requestAudioContextUnlock,
  resumeAudioContext,
} from "@/lib/audio/audio-context";
import {
  isSoundEffectsEnabled,
  soundEffectsVolumeSetting,
} from "@/lib/audio/sound-effects-setting";
import { getVolumeGain } from "@/lib/audio/stored-volume-setting";

export type SoundEffect = {
  readonly url: string;
};

export type SoundLayer = {
  sound: SoundEffect;
  offsetMs: number;
};

export type SoundVariation = {
  /** 再生の速さで揺らすので、長さもわずかに変わる。 */
  pitchCents: number;
  volumeRatio: number;
};

export const REPEATED_SOUND_VARIATION: SoundVariation = {
  pitchCents: 30,
  volumeRatio: 0.12,
};

type PlaySoundOptions = {
  delayMs?: number;
  variation?: SoundVariation;
  playbackRate?: number;
  volume?: number;
};

type SoundOutput = {
  context: AudioContext;
  master: GainNode;
};

/** 初期音量は最終段の補償ゲインと合わせて音源に近い大きさになるようにする。 */
const SOUND_EFFECTS_MAX_GAIN = 2.16;
/** 急に変えて音にノイズが乗らないよう、音量を変えたときにわずかに時間を掛ける。 */
const VOLUME_CHANGE_TIME_CONSTANT_SEC = 0.02;

let soundOutput: SoundOutput | null = null;
const requestedSoundLoads = new Map<string, Promise<void> | null>();
const soundBuffers = new Map<string, AudioBuffer>();
const soundUrlsWaitingForEnabled = new Set<string>();
let waitingForEnabled = false;

function getSoundEffectsGain(): number {
  return getVolumeGain(
    soundEffectsVolumeSetting.getVolume(),
    SOUND_EFFECTS_MAX_GAIN,
  );
}

export function defineSoundEffect(url: string): SoundEffect {
  return { url };
}

export function prepareSoundEffects(sounds: readonly SoundEffect[]): void {
  if (!canPlayAudio()) {
    return;
  }
  requestSoundEffects(sounds);
  // ブラウザは利用者が操作するまで音を出させないため、次の操作で AudioContext を作り動かせるよう待つ。
  requestAudioContextUnlock(isSoundEffectsEnabled);
}

export async function loadSoundEffects(
  sounds: readonly SoundEffect[],
  onProgress?: (progress: number) => void,
): Promise<void> {
  prepareSoundEffects(sounds);
  const loads = sounds.flatMap(({ url }) => requestedSoundLoads.get(url) ?? []);
  let settledCount = 0;
  await Promise.all(
    loads.map(async function reportSettled(load) {
      await load;
      settledCount += 1;
      onProgress?.(settledCount / loads.length);
    }),
  );
}

function requestSoundEffects(sounds: readonly SoundEffect[]) {
  for (const { url } of sounds) {
    if (requestedSoundLoads.get(url)) {
      continue;
    }
    if (isSoundEffectsEnabled()) {
      soundUrlsWaitingForEnabled.delete(url);
      requestedSoundLoads.set(url, loadSoundEffect(url));
    } else if (!requestedSoundLoads.has(url)) {
      requestedSoundLoads.set(url, null);
      waitForEnabledToLoad(url);
    }
  }
}

function waitForEnabledToLoad(url: string) {
  soundUrlsWaitingForEnabled.add(url);
  if (waitingForEnabled) {
    return;
  }
  waitingForEnabled = true;
  const unsubscribe = soundEffectsVolumeSetting.subscribe(
    function loadWaitingSoundsWhenEnabled() {
      if (!isSoundEffectsEnabled()) {
        return;
      }
      unsubscribe();
      waitingForEnabled = false;
      for (const waitingUrl of soundUrlsWaitingForEnabled) {
        requestedSoundLoads.set(waitingUrl, loadSoundEffect(waitingUrl));
      }
      soundUrlsWaitingForEnabled.clear();
    },
  );
}

function loadSoundEffect(url: string): Promise<void> | null {
  const decoding = decodeAudioFile(url);
  if (!decoding) {
    return null;
  }
  return decoding.then(
    function keepDecodedSound(buffer) {
      soundBuffers.set(url, buffer);
    },
    function forgetFailedRequest(error: unknown) {
      requestedSoundLoads.delete(url);
      if (import.meta.env.DEV) {
        console.warn(`効果音を読み込めない: ${url}`, error);
      }
    },
  );
}

function getSoundOutput(): SoundOutput | null {
  if (soundOutput) {
    return soundOutput;
  }
  const context = getAudioContext();
  if (!context) {
    return null;
  }

  const master = context.createGain();
  master.gain.value = getSoundEffectsGain();
  master.connect(getAudioOutput(context));

  soundOutput = { context, master };
  soundEffectsVolumeSetting.subscribe(applySoundEffectsVolume);
  return soundOutput;
}

function applySoundEffectsVolume() {
  if (!soundOutput) {
    return;
  }
  const { context, master } = soundOutput;
  const now = context.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setTargetAtTime(
    getSoundEffectsGain(),
    now,
    VOLUME_CHANGE_TIME_CONSTANT_SEC,
  );
}

export function playSound(
  sound: SoundEffect,
  options?: PlaySoundOptions,
): number | null {
  return playLayeredSound([{ sound, offsetMs: 0 }], options);
}

export function playLayeredSound(
  layers: readonly SoundLayer[],
  {
    delayMs = 0,
    variation,
    playbackRate = 1,
    volume = 1,
  }: PlaySoundOptions = {},
): number | null {
  if (!isSoundEffectsEnabled() || layers.length === 0) {
    return null;
  }
  const output = getSoundOutput();
  if (!output) {
    return null;
  }
  resumeAudioContext(output.context);
  requestSoundEffects(layers.map(({ sound }) => sound));

  const loadedLayers = getLoadedLayers(layers);
  if (!loadedLayers) {
    return null;
  }
  const startTime = output.context.currentTime + delayMs / 1000;
  const varied = variation ? pickVariationScale(variation) : NO_VARIATION_SCALE;
  const scale = {
    playbackRate: varied.playbackRate * playbackRate,
    volume: varied.volume * volume,
  };
  scheduleLayers(output, loadedLayers, startTime, scale);
  return delayMs + getLayersDurationMs(loadedLayers, scale);
}

type LoadedLayer = {
  buffer: AudioBuffer;
  offsetMs: number;
};

function getLoadedLayers(layers: readonly SoundLayer[]): LoadedLayer[] | null {
  const loadedLayers: LoadedLayer[] = [];
  for (const { sound, offsetMs } of layers) {
    const buffer = soundBuffers.get(sound.url);
    if (!buffer) {
      return null;
    }
    loadedLayers.push({ buffer, offsetMs });
  }
  return loadedLayers;
}

function getLayersDurationMs(
  layers: readonly LoadedLayer[],
  { playbackRate }: VariationScale,
): number {
  return Math.max(
    ...layers.map(
      ({ buffer, offsetMs }) =>
        offsetMs + (buffer.duration * 1000) / playbackRate,
    ),
  );
}

type VariationScale = {
  playbackRate: number;
  volume: number;
};

const NO_VARIATION_SCALE: VariationScale = { playbackRate: 1, volume: 1 };

function pickVariationScale({
  pitchCents,
  volumeRatio,
}: SoundVariation): VariationScale {
  const cents = pitchCents * pickSignedUnit();
  return {
    playbackRate: 2 ** (cents / 1200),
    volume: 1 + volumeRatio * pickSignedUnit(),
  };
}

function pickSignedUnit(): number {
  return Math.random() * 2 - 1;
}

/** 鳴らす時刻を待っている音。 */
const pendingSources = new Map<
  AudioBufferSourceNode,
  { context: AudioContext; startTime: number }
>();

/** 鳴らす時刻がまだ来ていない音を、すべて取りやめる。 */
export function cancelPendingSounds(): void {
  for (const [source, { context, startTime }] of pendingSources) {
    if (startTime > context.currentTime) {
      source.stop();
    }
  }
}

function scheduleLayers(
  { context, master }: SoundOutput,
  layers: readonly LoadedLayer[],
  soundStartTime: number,
  scale: VariationScale,
) {
  const volume = context.createGain();
  volume.gain.value = scale.volume;
  volume.connect(master);

  let playingLayerCount = layers.length;
  for (const { buffer, offsetMs } of layers) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = scale.playbackRate;
    source.connect(volume);
    source.addEventListener("ended", function disconnect() {
      source.disconnect();
      pendingSources.delete(source);
      playingLayerCount -= 1;
      if (playingLayerCount === 0) {
        volume.disconnect();
      }
    });
    const startTime = soundStartTime + offsetMs / 1000;
    source.start(startTime);
    pendingSources.set(source, { context, startTime });
  }
}
