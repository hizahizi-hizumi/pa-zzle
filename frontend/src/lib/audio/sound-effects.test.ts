import type { MockInstance } from "vitest";

import type { SoundEffect, SoundLayer } from "@/lib/audio/sound-effects";

import type { VolumeSetting } from "@/lib/audio/stored-volume-setting";

type SoundEffects = typeof import("@/lib/audio/sound-effects");

type FakeAudioBuffer = { url: string; duration: number };

function createFakeBufferSource() {
  return {
    buffer: null as FakeAudioBuffer | null,
    playbackRate: { value: 1 },
    connect: vi.fn(),
    disconnect: vi.fn(),
    addEventListener: vi.fn(),
    start: vi.fn<(when: number) => void>(),
    stop: vi.fn(),
  };
}

function createFakeGain() {
  return {
    gain: {
      value: 1,
      setValueAtTime: vi.fn(),
      setTargetAtTime: vi.fn<(target: number, time: number) => void>(),
      cancelScheduledValues: vi.fn(),
    },
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  state: AudioContextState = "suspended";
  currentTime = 10;
  destination = {};
  sources: ReturnType<typeof createFakeBufferSource>[] = [];
  gains: ReturnType<typeof createFakeGain>[] = [];
  resume = vi.fn(async () => {
    this.state = "running";
  });
  addEventListener = vi.fn();

  constructor() {
    FakeAudioContext.instances.push(this);
  }

  createBufferSource() {
    const source = createFakeBufferSource();
    this.sources.push(source);
    return source;
  }

  createGain() {
    const gain = createFakeGain();
    this.gains.push(gain);
    return gain;
  }

  createDynamicsCompressor() {
    return {
      threshold: { value: 0 },
      knee: { value: 0 },
      ratio: { value: 0 },
      attack: { value: 0 },
      release: { value: 0 },
      connect: vi.fn(),
    };
  }
}

class FakeOfflineAudioContext {
  async decodeAudioData(data: ArrayBuffer): Promise<FakeAudioBuffer> {
    return { url: new TextDecoder().decode(data), duration: 0.2 };
  }
}

function stubFetch(failingUrls: Iterable<string> = []) {
  const failing = new Set(failingUrls);
  const fetch = vi.fn(async (url: string) => ({
    ok: !failing.has(url),
    arrayBuffer: async () => new TextEncoder().encode(url).buffer,
  }));
  vi.stubGlobal("fetch", fetch);
  return Object.assign(fetch, { failing });
}

function stubWebAudio() {
  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal("OfflineAudioContext", FakeOfflineAudioContext);
}

function finishLoading(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function importSoundEffects(): Promise<
  SoundEffects & { setSoundEffectsVolume: VolumeSetting["setVolume"] }
> {
  vi.resetModules();
  const [soundEffects, setting] = await Promise.all([
    import("@/lib/audio/sound-effects"),
    import("@/lib/audio/sound-effects-setting"),
  ]);
  return {
    ...soundEffects,
    setSoundEffectsVolume: setting.soundEffectsVolumeSetting.setVolume,
  };
}

function getStartedSources() {
  return (
    FakeAudioContext.instances[0]?.sources.map(
      ({ buffer, playbackRate, start }) => ({
        url: buffer?.url,
        playbackRate: playbackRate.value,
        when: start.mock.calls[0]?.[0],
      }),
    ) ?? []
  );
}

afterEach(() => {
  FakeAudioContext.instances = [];
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("playSound", () => {
  describe("Web Audio API が無い環境の場合", () => {
    let soundEffects: SoundEffects;
    let fetch: ReturnType<typeof stubFetch>;
    let sound: SoundEffect;

    beforeEach(async () => {
      vi.stubGlobal("AudioContext", undefined);
      vi.stubGlobal("OfflineAudioContext", undefined);
      fetch = stubFetch();
      soundEffects = await importSoundEffects();
      sound = soundEffects.defineSoundEffect("/tap.flac");
      soundEffects.prepareSoundEffects([sound]);
    });

    test("音声ファイルを読み込まず、何もせずに終わること", () => {
      const act = () => soundEffects.playSound(sound);

      expect(act).not.toThrow();
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe("読み込みを終えた効果音の場合", () => {
    let soundEffects: SoundEffects;
    let sound: SoundEffect;

    beforeEach(async () => {
      stubWebAudio();
      stubFetch();
      soundEffects = await importSoundEffects();
      sound = soundEffects.defineSoundEffect("/tap.flac");
      soundEffects.prepareSoundEffects([sound]);
      await finishLoading();
    });

    test("止まっている AudioContext を動かし、遅らせた時刻から鳴らすこと", () => {
      soundEffects.playSound(sound, { delayMs: 500 });

      expect(FakeAudioContext.instances[0]?.resume).toHaveBeenCalled();
      expect(getStartedSources()).toEqual([
        { url: "/tap.flac", playbackRate: 1, when: 10.5 },
      ]);
    });

    test("遅らせた時間を含め、鳴り終わるまでの時間を返すこと", () => {
      const remainingMs = soundEffects.playSound(sound, { delayMs: 500 });

      expect(remainingMs).toBe(700);
    });
  });

  describe("読み込みを終えた効果音と同じ URL から別に作った効果音の場合", () => {
    let soundEffects: SoundEffects;
    let fetch: ReturnType<typeof stubFetch>;
    let sameUrlSound: SoundEffect;

    beforeEach(async () => {
      stubWebAudio();
      fetch = stubFetch();
      soundEffects = await importSoundEffects();
      soundEffects.prepareSoundEffects([
        soundEffects.defineSoundEffect("/tap.flac"),
      ]);
      await finishLoading();
      sameUrlSound = soundEffects.defineSoundEffect("/tap.flac");
    });

    test("読み直さずに鳴らすこと", () => {
      soundEffects.playSound(sameUrlSound);

      expect(fetch).toHaveBeenCalledOnce();
      expect(getStartedSources()).toEqual([
        { url: "/tap.flac", playbackRate: 1, when: 10 },
      ]);
    });
  });

  describe("まだ読み込めていない効果音の場合", () => {
    let soundEffects: SoundEffects;
    let sound: SoundEffect;
    let respond: () => void;

    beforeEach(async () => {
      stubWebAudio();
      const fetchResponded = new Promise<void>((resolve) => {
        respond = resolve;
      });
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          await fetchResponded;
          return {
            ok: true,
            arrayBuffer: async () => new TextEncoder().encode(url).buffer,
          };
        }),
      );
      soundEffects = await importSoundEffects();
      sound = soundEffects.defineSoundEffect("/tap.flac");
      soundEffects.prepareSoundEffects([sound]);
    });

    test("読み込みを待って遅れて鳴らすことをしないこと", async () => {
      soundEffects.playSound(sound);
      respond();
      await finishLoading();

      expect(getStartedSources()).toEqual([]);
    });
  });

  describe("読み込みを頼んでいない効果音の場合", () => {
    let soundEffects: SoundEffects;
    let fetch: ReturnType<typeof stubFetch>;
    let sound: SoundEffect;

    beforeEach(async () => {
      stubWebAudio();
      fetch = stubFetch();
      soundEffects = await importSoundEffects();
      sound = soundEffects.defineSoundEffect("/tap.flac");
    });

    test("鳴らさずに読み込みを始めること", () => {
      soundEffects.playSound(sound);

      expect(getStartedSources()).toEqual([]);
      expect(fetch).toHaveBeenCalledExactlyOnceWith("/tap.flac");
    });

    describe("一度鳴らそうとして読み込みを終えた場合", () => {
      beforeEach(async () => {
        soundEffects.playSound(sound);
        await finishLoading();
      });

      test("次は鳴らすこと", () => {
        soundEffects.playSound(sound);

        expect(getStartedSources()).toEqual([
          { url: "/tap.flac", playbackRate: 1, when: 10 },
        ]);
      });
    });
  });

  describe("音量が 0 の設定の場合", () => {
    let soundEffects: Awaited<ReturnType<typeof importSoundEffects>>;
    let sound: SoundEffect;

    beforeEach(async () => {
      stubWebAudio();
      stubFetch();
      soundEffects = await importSoundEffects();
      sound = soundEffects.defineSoundEffect("/tap.flac");
      soundEffects.prepareSoundEffects([sound]);
      await finishLoading();
      soundEffects.setSoundEffectsVolume(0);
    });

    test("AudioContext を作らず、鳴らさなかったことを返すこと", () => {
      const remainingMs = soundEffects.playSound(sound);

      expect(FakeAudioContext.instances).toEqual([]);
      expect(remainingMs).toBeNull();
    });
  });

  describe("鳴らしている間に音量を 0 にした場合", () => {
    let soundEffects: Awaited<ReturnType<typeof importSoundEffects>>;

    beforeEach(async () => {
      stubWebAudio();
      stubFetch();
      soundEffects = await importSoundEffects();
      const sound = soundEffects.defineSoundEffect("/tap.flac");
      soundEffects.prepareSoundEffects([sound]);
      await finishLoading();
      soundEffects.playSound(sound);
    });

    test("鳴っている音を出口で消すこと", () => {
      soundEffects.setSoundEffectsVolume(0);

      const master = FakeAudioContext.instances[0]?.gains[0];
      expect(master?.gain.setTargetAtTime).toHaveBeenCalledWith(
        0,
        10,
        expect.any(Number),
      );
    });
  });

  describe("鳴らしている間に初期の音量から 1 段階下げた場合", () => {
    let soundEffects: Awaited<ReturnType<typeof importSoundEffects>>;
    let master: ReturnType<typeof createFakeGain> | undefined;
    let initialGain: number;

    beforeEach(async () => {
      stubWebAudio();
      stubFetch();
      soundEffects = await importSoundEffects();
      const sound = soundEffects.defineSoundEffect("/tap.flac");
      soundEffects.prepareSoundEffects([sound]);
      await finishLoading();
      soundEffects.playSound(sound);
      master = FakeAudioContext.instances[0]?.gains[0];
      initialGain = master?.gain.value ?? 0;
    });

    test("鳴っている音も含め、出口の大きさを音量の比の二乗にすること", () => {
      soundEffects.setSoundEffectsVolume(4);

      const target = master?.gain.setTargetAtTime.mock.lastCall?.[0];
      expect(target).toBeCloseTo(initialGain * (4 / 5) ** 2);
    });
  });
});

describe("playLayeredSound", () => {
  describe("読み込みを終えた素材を重ねた場合", () => {
    let soundEffects: SoundEffects;
    let layers: SoundLayer[];

    beforeEach(async () => {
      stubWebAudio();
      stubFetch();
      vi.spyOn(Math, "random").mockReturnValue(1);
      soundEffects = await importSoundEffects();
      layers = [
        { sound: soundEffects.defineSoundEffect("/low.flac"), offsetMs: 0 },
        { sound: soundEffects.defineSoundEffect("/high.flac"), offsetMs: 50 },
      ];
      soundEffects.prepareSoundEffects(layers.map(({ sound }) => sound));
      await finishLoading();
    });

    test("素材ごとにずらした時刻から鳴らすこと", () => {
      soundEffects.playLayeredSound(layers, { delayMs: 500 });

      expect(getStartedSources()).toEqual([
        { url: "/low.flac", playbackRate: 1, when: 10.5 },
        { url: "/high.flac", playbackRate: 1, when: 10.55 },
      ]);
    });

    test("鳴らす時刻がまだ来ていない素材だけを取りやめられること", () => {
      soundEffects.playLayeredSound(layers);

      soundEffects.cancelPendingSounds();

      const stopCounts = FakeAudioContext.instances[0]?.sources.map(
        ({ stop }) => stop.mock.calls.length,
      );
      expect(stopCounts).toEqual([0, 1]);
    });

    describe("揺らぎを付けた場合", () => {
      const variation = { pitchCents: 1200, volumeRatio: 0.5 };

      test("素材すべてを同じ幅だけ高く大きくして鳴らすこと", () => {
        soundEffects.playLayeredSound(layers, { variation });

        const effectVolumes = FakeAudioContext.instances[0]?.gains
          .slice(1)
          .map(({ gain }) => gain.value);
        expect(
          getStartedSources().map(({ playbackRate }) => playbackRate),
        ).toEqual([2, 2]);
        expect(effectVolumes).toEqual([1.5]);
      });
    });

    describe("再生の速さと音量を渡した場合", () => {
      const options = {
        variation: { pitchCents: 1200, volumeRatio: 0.5 },
        playbackRate: 1.5,
        volume: 0.5,
      };

      test("揺らぎに掛け合わせて、素材すべてを同じ速さと音量で鳴らすこと", () => {
        soundEffects.playLayeredSound(layers, options);

        const effectVolumes = FakeAudioContext.instances[0]?.gains
          .slice(1)
          .map(({ gain }) => gain.value);
        expect(
          getStartedSources().map(({ playbackRate }) => playbackRate),
        ).toEqual([3, 3]);
        expect(effectVolumes).toEqual([0.75]);
      });
    });
  });

  describe("読み込みに失敗した素材を含む場合", () => {
    let soundEffects: SoundEffects;
    let layers: SoundLayer[];

    beforeEach(async () => {
      stubWebAudio();
      stubFetch(["/missing.flac"]);
      vi.spyOn(console, "warn").mockImplementation(() => {});
      soundEffects = await importSoundEffects();
      layers = [
        { sound: soundEffects.defineSoundEffect("/tap.flac"), offsetMs: 0 },
        { sound: soundEffects.defineSoundEffect("/missing.flac"), offsetMs: 0 },
      ];
      soundEffects.prepareSoundEffects(layers.map(({ sound }) => sound));
      await finishLoading();
    });

    test("どの素材も鳴らさないこと", () => {
      soundEffects.playLayeredSound(layers);

      expect(getStartedSources()).toEqual([]);
    });
  });
});

describe("prepareSoundEffects", () => {
  describe("音量が 0 より大きい設定の場合", () => {
    let soundEffects: SoundEffects;
    let fetch: ReturnType<typeof stubFetch>;
    let sound: SoundEffect;

    beforeEach(async () => {
      stubWebAudio();
      fetch = stubFetch();
      soundEffects = await importSoundEffects();
      sound = soundEffects.defineSoundEffect("/tap.flac");
    });

    test("利用者が操作するまで AudioContext を作らず、音声ファイルの読み込みを始めること", () => {
      soundEffects.prepareSoundEffects([sound]);

      expect(FakeAudioContext.instances).toEqual([]);
      expect(fetch).toHaveBeenCalledExactlyOnceWith("/tap.flac");
    });

    test("同じ URL の効果音を一度だけ読み込むこと", () => {
      soundEffects.prepareSoundEffects([sound]);
      soundEffects.prepareSoundEffects([
        soundEffects.defineSoundEffect("/tap.flac"),
      ]);

      expect(fetch).toHaveBeenCalledOnce();
    });

    describe("呼んだ後に利用者が操作した場合", () => {
      beforeEach(() => {
        soundEffects.prepareSoundEffects([sound]);
      });

      test("AudioContext を作って動かすこと", () => {
        window.dispatchEvent(new Event("pointerdown"));

        expect(FakeAudioContext.instances[0]?.resume).toHaveBeenCalled();
      });
    });
  });

  describe("読み込みに失敗した効果音の場合", () => {
    let soundEffects: SoundEffects;
    let fetch: ReturnType<typeof stubFetch>;
    let warn: MockInstance<typeof console.warn>;
    let sound: SoundEffect;

    beforeEach(async () => {
      stubWebAudio();
      fetch = stubFetch(["/tap.flac"]);
      warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      soundEffects = await importSoundEffects();
      sound = soundEffects.defineSoundEffect("/tap.flac");
    });

    test("読み込めなかった URL を警告すること", async () => {
      soundEffects.prepareSoundEffects([sound]);
      await finishLoading();

      const warnedMessages = warn.mock.calls.map(([message]) => message);
      expect(warnedMessages).toEqual(["効果音を読み込めない: /tap.flac"]);
    });

    describe("失敗した後に読み込めるようになった場合", () => {
      beforeEach(async () => {
        soundEffects.prepareSoundEffects([sound]);
        await finishLoading();
        fetch.failing.clear();
      });

      test("もう一度呼ぶと読み直し、鳴らせるようにすること", async () => {
        soundEffects.prepareSoundEffects([sound]);
        await finishLoading();
        soundEffects.playSound(sound);

        expect(fetch).toHaveBeenCalledTimes(2);
        expect(getStartedSources()).toHaveLength(1);
      });
    });
  });

  describe("音量が 0 の設定の場合", () => {
    let soundEffects: Awaited<ReturnType<typeof importSoundEffects>>;
    let fetch: ReturnType<typeof stubFetch>;
    let sound: SoundEffect;

    beforeEach(async () => {
      stubWebAudio();
      fetch = stubFetch();
      soundEffects = await importSoundEffects();
      soundEffects.setSoundEffectsVolume(0);
      sound = soundEffects.defineSoundEffect("/tap.flac");
    });

    test("音声ファイルを読み込まないこと", () => {
      soundEffects.prepareSoundEffects([sound]);

      expect(fetch).not.toHaveBeenCalled();
    });

    describe("呼んだ後に音量を上げた場合", () => {
      beforeEach(async () => {
        soundEffects.prepareSoundEffects([sound]);
        soundEffects.setSoundEffectsVolume(6);
        await finishLoading();
      });

      test("読み込み、鳴らせるようにすること", () => {
        soundEffects.playSound(sound);

        expect(fetch).toHaveBeenCalledExactlyOnceWith("/tap.flac");
        expect(getStartedSources()).toHaveLength(1);
      });
    });
  });
});

describe("loadSoundEffects", () => {
  describe("音量が0より大きく、読み込めない効果音を含む場合", () => {
    let soundEffects: SoundEffects;
    let sounds: SoundEffect[];
    let reportedProgress: number[];

    beforeEach(async () => {
      stubWebAudio();
      stubFetch(["/missing.flac"]);
      vi.spyOn(console, "warn").mockImplementation(() => {});
      soundEffects = await importSoundEffects();
      sounds = ["/tap.flac", "/missing.flac"].map(
        soundEffects.defineSoundEffect,
      );
      reportedProgress = [];
    });

    test("すべて済むまで待ち、済んだ割合を知らせること", async () => {
      await soundEffects.loadSoundEffects(sounds, (progress) => {
        reportedProgress.push(progress);
      });

      expect(reportedProgress).toEqual([0.5, 1]);
    });

    test("読み込めた効果音は待ち終えたときに鳴らせること", async () => {
      await soundEffects.loadSoundEffects(sounds);
      soundEffects.playSound(sounds[0]!);

      expect(getStartedSources().map(({ url }) => url)).toEqual(["/tap.flac"]);
    });
  });

  describe("音量が0の場合", () => {
    let soundEffects: Awaited<ReturnType<typeof importSoundEffects>>;
    let fetch: ReturnType<typeof stubFetch>;
    let sound: SoundEffect;
    let reportedProgress: number[];

    beforeEach(async () => {
      stubWebAudio();
      fetch = stubFetch();
      soundEffects = await importSoundEffects();
      soundEffects.setSoundEffectsVolume(0);
      sound = soundEffects.defineSoundEffect("/tap.flac");
      reportedProgress = [];
    });

    test("読み込まずに待ち終えること", async () => {
      await soundEffects.loadSoundEffects([sound], (progress) => {
        reportedProgress.push(progress);
      });

      expect(fetch).not.toHaveBeenCalled();
      expect(reportedProgress).toEqual([]);
    });
  });
});
