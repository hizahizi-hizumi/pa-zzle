import blockStoppedSoundUrl from "@/games/ice-floor-maze/assets/sounds/block-stopped.flac";
import blockedSoundUrl from "@/games/ice-floor-maze/assets/sounds/blocked.flac";
import clearedSoundUrl from "@/games/ice-floor-maze/assets/sounds/cleared.flac";
import floorStoppedSoundUrl from "@/games/ice-floor-maze/assets/sounds/floor-stopped.flac";
import glidedLongSoundUrl from "@/games/ice-floor-maze/assets/sounds/glided-long.flac";
import glidedShortSoundUrl from "@/games/ice-floor-maze/assets/sounds/glided-short.flac";
import goalPassedSoundUrl from "@/games/ice-floor-maze/assets/sounds/goal-passed.flac";
import iceCrackedSoundUrl from "@/games/ice-floor-maze/assets/sounds/ice-cracked.flac";
import rockCrumbledSoundUrl from "@/games/ice-floor-maze/assets/sounds/rock-crumbled.flac";
import slidSoundUrl from "@/games/ice-floor-maze/assets/sounds/slid.flac";
import snowPushedSoundUrl from "@/games/ice-floor-maze/assets/sounds/snow-pushed.flac";
import stoppedSoundUrl from "@/games/ice-floor-maze/assets/sounds/stopped.flac";
import type {
  IceFloorMazeBlockedInput,
  IceFloorMazeLastSlide,
} from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import {
  getIceFloorMazeBlockContactMs,
  getIceFloorMazeCrackDelayMs,
  getIceFloorMazeSlideDurationMs,
  getIceFloorMazeSlideProgressMs,
  getIceFloorMazeSnowPushDelayMs,
} from "@/games/ice-floor-maze/ui/board/slide-timing";
import type { GameProgress } from "@/games/play";
import {
  useClearSound,
  useOperationSound,
  usePrepareSoundEffects,
} from "@/games/play-sound-effects";
import {
  defineSoundEffect,
  playSound,
  REPEATED_SOUND_VARIATION,
  type SoundEffect,
} from "@/lib/audio/sound-effects";
import { prefersReducedMotion } from "@/lib/motion";

const slidSound = defineSoundEffect(slidSoundUrl);

/** durationMs は scripts/assets/ice_floor_maze_glide_sounds.py の音声生成時間と同期させる。 */
const glideSounds = [
  { sound: defineSoundEffect(glidedShortSoundUrl), durationMs: 170 },
  { sound: defineSoundEffect(glidedLongSoundUrl), durationMs: 300 },
] as const;
const GLIDE_SOUND_MIN_DISTANCE = 3;

const stoppedSound = defineSoundEffect(stoppedSoundUrl);

const floorStoppedSound = defineSoundEffect(floorStoppedSoundUrl);

const blockedSound = defineSoundEffect(blockedSoundUrl);

const rockCrumbledSound = defineSoundEffect(rockCrumbledSoundUrl);

const snowPushedSound = defineSoundEffect(snowPushedSoundUrl);

const blockStoppedSound = defineSoundEffect(blockStoppedSoundUrl);
const BLOCK_STOPPED_SOUND_LEAD_MS = 40;

const iceCrackedSound = defineSoundEffect(iceCrackedSoundUrl);

const goalPassedSound = defineSoundEffect(goalPassedSoundUrl);

const clearedSound = defineSoundEffect(clearedSoundUrl);

const iceFloorMazeSounds: readonly SoundEffect[] = [
  slidSound,
  ...glideSounds.map(({ sound }) => sound),
  stoppedSound,
  floorStoppedSound,
  blockedSound,
  rockCrumbledSound,
  snowPushedSound,
  blockStoppedSound,
  iceCrackedSound,
  goalPassedSound,
  clearedSound,
];

function playSlideSounds(slide: IceFloorMazeLastSlide, goal: number | null) {
  // 動きを減らす設定では駒が終点へ飛び、地形もすぐ変化後の姿になるため、途中の音を省く。
  const reducedMotion = prefersReducedMotion();
  const distance = slide.path.length;
  const stopDelayMs = reducedMotion
    ? 0
    : getIceFloorMazeSlideDurationMs(distance);

  if (!reducedMotion) {
    playSound(slidSound, { variation: REPEATED_SOUND_VARIATION });
    if (distance >= GLIDE_SOUND_MIN_DISTANCE) {
      playGlideSound(stopDelayMs);
    }
    if (slide.passedGoal && goal !== null) {
      playSound(goalPassedSound, {
        delayMs: getIceFloorMazeSlideProgressMs(
          distance,
          slide.path.indexOf(goal) + 1,
        ),
      });
    }
  }
  // ゴールで止まった滑りは完成演出のクリア音が止まりを返すので、止まる音を鳴らさない。
  if (slide.crumbledRock !== null) {
    playSound(rockCrumbledSound, { delayMs: stopDelayMs });
  } else if (slide.pushedSnow) {
    playSound(snowPushedSound, {
      delayMs: reducedMotion ? 0 : getIceFloorMazeSnowPushDelayMs(slide),
    });
  } else if (slide.movedBlock) {
    playSound(blockStoppedSound, {
      delayMs: reducedMotion
        ? 0
        : Math.max(
            getIceFloorMazeBlockContactMs(slide, slide.movedBlock.from),
            stopDelayMs - BLOCK_STOPPED_SOUND_LEAD_MS,
          ),
    });
  } else if (!slide.isClearingMove) {
    playSound(slide.stoppedOnFloor ? floorStoppedSound : stoppedSound, {
      delayMs: stopDelayMs,
      variation: REPEATED_SOUND_VARIATION,
    });
  }
  const crackDelaysMs = reducedMotion
    ? slide.crackedIce.length > 0
      ? [0]
      : []
    : slide.crackedIce.map((cell) => getIceFloorMazeCrackDelayMs(slide, cell));
  for (const delayMs of crackDelaysMs) {
    playSound(iceCrackedSound, {
      delayMs,
      variation: REPEATED_SOUND_VARIATION,
    });
  }
}

function playGlideSound(slideMs: number) {
  const { sound, durationMs } = glideSounds.reduce((nearest, candidate) =>
    Math.abs(candidate.durationMs - slideMs) <
    Math.abs(nearest.durationMs - slideMs)
      ? candidate
      : nearest,
  );
  playSound(sound, {
    variation: REPEATED_SOUND_VARIATION,
    playbackRate: durationMs / slideMs,
  });
}

function playBlockedSound() {
  // 動きを減らす設定では駒を押し戻さない。
  if (!prefersReducedMotion()) {
    playSound(blockedSound);
  }
}

export function useIceFloorMazeSoundEffects(
  lastSlide: IceFloorMazeLastSlide | null,
  blockedInput: IceFloorMazeBlockedInput | null,
  goal: number | null,
  progress: GameProgress,
) {
  usePrepareSoundEffects(iceFloorMazeSounds);
  useOperationSound(lastSlide, function playSlideOperationSounds(slide) {
    playSlideSounds(slide, goal);
  });
  useOperationSound(blockedInput, playBlockedSound);
  useClearSound(
    progress,
    function playClearSound() {
      // 完成演出の輪は、駒がゴールに滑り着いてから広がる。
      playSound(clearedSound, {
        delayMs: lastSlide?.isClearingMove
          ? getIceFloorMazeSlideDurationMs(lastSlide.path.length)
          : 0,
      });
    },
    {
      // 動きを減らす設定でも、駒がゴールに止まった姿を少し見せてから結果へ進む。
      playReducedMotionClearSound() {
        playSound(clearedSound);
      },
    },
  );
}
