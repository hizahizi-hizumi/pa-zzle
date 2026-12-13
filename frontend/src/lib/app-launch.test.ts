import type { AppLaunchTitle } from "@/lib/app-launch";
import type { SoundEffect } from "@/lib/audio/sound-effects";

type AppLaunch = typeof import("@/lib/app-launch");
type SoundEffectsSetting = typeof import("@/lib/audio/sound-effects-setting");

type SoundLoading = {
  reportProgress: (progress: number) => void;
  finish: () => void;
};

const { soundLoadings, loadSoundEffects } = vi.hoisted(() => {
  const soundLoadings: SoundLoading[] = [];
  const loadSoundEffects = vi.fn(
    (
      _sounds: readonly SoundEffect[],
      onProgress?: (progress: number) => void,
    ) =>
      new Promise<void>((resolve) => {
        soundLoadings.push({
          reportProgress: (progress) => onProgress?.(progress),
          finish: resolve,
        });
      }),
  );
  return { soundLoadings, loadSoundEffects };
});

vi.mock("@/lib/audio/sound-effects", () => ({ loadSoundEffects }));

const sounds: readonly SoundEffect[] = [
  { url: "/select.flac" },
  { url: "/tap.flac" },
];

/** 一度だけ始められるモジュールの状態を、テストごとに作り直して読み込む。 */
async function importAppLaunch(): Promise<
  AppLaunch & Pick<SoundEffectsSetting, "soundEffectsVolumeSetting">
> {
  vi.resetModules();
  const [appLaunch, setting] = await Promise.all([
    import("@/lib/app-launch"),
    import("@/lib/audio/sound-effects-setting"),
  ]);
  return {
    ...appLaunch,
    soundEffectsVolumeSetting: setting.soundEffectsVolumeSetting,
  };
}

/** 読み込みの終わりを受け取った後の状態まで進める。 */
async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  soundLoadings.length = 0;
  loadSoundEffects.mockClear();
  vi.useRealTimers();
  window.localStorage.clear();
});

describe("startAppLaunch", () => {
  describe("タイトルを出さない場合", () => {
    let appLaunch: AppLaunch;

    beforeEach(async () => {
      appLaunch = await importAppLaunch();
    });

    test("タイトルを出さずに、効果音すべての読み込みを始めること", () => {
      appLaunch.startAppLaunch({ showTitle: false, allSounds: sounds });

      const title = appLaunch.getAppLaunchTitle();
      expect(title).toEqual({ status: "hidden" });
      expect(loadSoundEffects).toHaveBeenCalledWith(sounds);
    });
  });

  describe("タイトルを出す場合", () => {
    let appLaunch: AppLaunch;

    beforeEach(async () => {
      appLaunch = await importAppLaunch();
      appLaunch.startAppLaunch({ showTitle: true, allSounds: sounds });
    });

    test("効果音すべての読み込みを待ち、進みを見せること", () => {
      soundLoadings[0]?.reportProgress(0.5);

      const title = appLaunch.getAppLaunchTitle();
      expect(loadSoundEffects).toHaveBeenCalledWith(
        sounds,
        expect.any(Function),
      );
      expect(title).toEqual({ status: "loading", progressRatio: 0.5 });
    });

    test("読み込みが済んだら入れるようにすること", async () => {
      soundLoadings[0]?.finish();
      await settle();

      const title = appLaunch.getAppLaunchTitle();
      expect(title).toEqual({ status: "ready" });
    });

    test("上限の直前までは待つこと", async () => {
      await vi.advanceTimersByTimeAsync(
        appLaunch._private.SOUND_LOADING_LIMIT_MS - 1,
      );

      const title = appLaunch.getAppLaunchTitle();
      expect(title.status).toBe("loading");
    });

    test("上限まで待っても済まなければ、待つのをやめて入れるようにすること", async () => {
      await vi.advanceTimersByTimeAsync(
        appLaunch._private.SOUND_LOADING_LIMIT_MS,
      );

      const title = appLaunch.getAppLaunchTitle();
      expect(title).toEqual({ status: "ready" });
    });

    test("待つのをやめた後に届いた進みでは、入れる状態を変えないこと", async () => {
      await vi.advanceTimersByTimeAsync(
        appLaunch._private.SOUND_LOADING_LIMIT_MS,
      );
      soundLoadings[0]?.reportProgress(0.9);

      const title = appLaunch.getAppLaunchTitle();
      expect(title).toEqual({ status: "ready" });
    });

    test("2回目は何もしないこと", () => {
      appLaunch.startAppLaunch({ showTitle: false, allSounds: sounds });

      const title = appLaunch.getAppLaunchTitle();
      expect(title.status).toBe("loading");
      expect(loadSoundEffects).toHaveBeenCalledOnce();
    });
  });

  describe("効果音の音量が0の場合", () => {
    let appLaunch: AppLaunch;

    beforeEach(async () => {
      const imported = await importAppLaunch();
      imported.soundEffectsVolumeSetting.setVolume(0);
      appLaunch = imported;
    });

    test("待たずに入れるようにすること", () => {
      appLaunch.startAppLaunch({ showTitle: true, allSounds: sounds });

      const title = appLaunch.getAppLaunchTitle();
      expect(title).toEqual({ status: "ready" });
    });
  });

  describe("待っている間に効果音の音量を0にした場合", () => {
    let appLaunch: Awaited<ReturnType<typeof importAppLaunch>>;

    beforeEach(async () => {
      appLaunch = await importAppLaunch();
      appLaunch.startAppLaunch({ showTitle: true, allSounds: sounds });
    });

    test("待つのをやめて入れるようにすること", () => {
      appLaunch.soundEffectsVolumeSetting.setVolume(0);

      const title = appLaunch.getAppLaunchTitle();
      expect(title).toEqual({ status: "ready" });
    });
  });
});

describe("enterApp", () => {
  describe("読み込みを待っている場合", () => {
    let appLaunch: AppLaunch;
    let notifiedTitles: AppLaunchTitle[];

    beforeEach(async () => {
      appLaunch = await importAppLaunch();
      appLaunch.startAppLaunch({ showTitle: true, allSounds: sounds });
      notifiedTitles = [];
      appLaunch.subscribeAppLaunchTitle(() => {
        notifiedTitles.push(appLaunch.getAppLaunchTitle());
      });
    });

    test("タイトルを閉じ、後から読み込みが済んでも出し直さないこと", async () => {
      appLaunch.enterApp();
      soundLoadings[0]?.finish();
      await settle();

      expect(notifiedTitles).toEqual([{ status: "hidden" }]);
    });
  });
});
