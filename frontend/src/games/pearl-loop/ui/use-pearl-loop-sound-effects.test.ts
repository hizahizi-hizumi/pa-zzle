import { act, cleanup, renderHook } from "@testing-library/react";

import type { PearlLoopBoardOrigin } from "@/games/pearl-loop/play/use-pearl-loop-play";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import {
  createEmptyPearlLoopEdgeStates,
  type PearlLoopEdgeState,
  type PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import { getPearlTwinkleStartMs } from "@/games/pearl-loop/ui/board/constellation-clear";
import { usePearlLoopSoundEffects } from "@/games/pearl-loop/ui/use-pearl-loop-sound-effects";
import type { GameProgress } from "@/games/play";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

type SoundProps = {
  edgeStates: PearlLoopEdgeStates;
  boardOrigin: PearlLoopBoardOrigin;
  progress: GameProgress;
};

/** 横の辺は 0〜17、縦の辺は 18〜31。0〜5 の両端には真珠が無く、左端の黒には 6・18・25 がつながる。 */
const board = parsePearlLoopBoard([".......", "B.W.B.W", ".B....."]);
const empty = createEmptyPearlLoopEdgeStates(board);
const pearlCount = 5;

function fillEdges(
  edges: readonly number[],
  filled: PearlLoopEdgeState,
): PearlLoopEdgeStates {
  return empty.map((state, edge) => (edges.includes(edge) ? filled : state));
}

function listPlayedSounds() {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    delayMs: options?.delayMs,
    playbackRate: options?.playbackRate,
    varied: options?.variation !== undefined,
  }));
}

function listPlayedNames() {
  return listPlayedSounds().map(({ name }) => name);
}

describe("usePearlLoopSoundEffects", () => {
  let rerender: (props: SoundProps) => void;
  let unmount: () => void;

  function renderSoundEffects({
    reduced = false,
    edgeStates = empty,
  }: {
    reduced?: boolean;
    edgeStates?: PearlLoopEdgeStates;
  } = {}) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender, unmount } = renderHook(
      ({ edgeStates, boardOrigin, progress }: SoundProps) =>
        usePearlLoopSoundEffects(board, edgeStates, boardOrigin, progress),
      {
        initialProps: {
          edgeStates,
          boardOrigin: "operated",
          progress: "playing",
        } as SoundProps,
      },
    ));
  }

  function operate(edgeStates: PearlLoopEdgeStates) {
    rerender({ edgeStates, boardOrigin: "operated", progress: "playing" });
  }

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "performance"],
    });
  });

  afterEach(() => {
    cleanup();
    vi.mocked(playSound).mockClear();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  describe("何も引いていない盤面の場合", () => {
    beforeEach(() => {
      renderSoundEffects();
    });

    test("引いた糸の音を、高さを散らしてすぐ鳴らすこと", () => {
      operate(fillEdges([0], "thread"));

      expect(listPlayedSounds()).toEqual([
        {
          name: "line-drawn",
          delayMs: 0,
          playbackRate: undefined,
          varied: true,
        },
      ]);
    });

    test("付けた×の音を鳴らすこと", () => {
      operate(fillEdges([0], "cross"));

      expect(listPlayedNames()).toEqual(["cross-marked"]);
    });

    test("1度に何本も引いたら40msずつずらし、120msより遅れる分は鳴らさないこと", () => {
      operate(fillEdges([0, 1, 2, 3, 4, 5], "thread"));

      expect(listPlayedSounds().map(({ delayMs }) => delayMs)).toEqual([
        0, 40, 80, 120,
      ]);
    });

    test("前の音の直後に引いた糸の音を、前の音から40ms後にすること", () => {
      operate(fillEdges([0], "thread"));
      vi.advanceTimersByTime(10);
      operate(fillEdges([0, 1], "thread"));

      expect(listPlayedSounds().map(({ delayMs }) => delayMs)).toEqual([0, 30]);
    });

    test("盤面が変わらない描き直しでは鳴らさないこと", () => {
      operate([...empty]);

      expect(listPlayedNames()).toEqual([]);
    });
  });

  describe("糸を引いた盤面から始めた場合", () => {
    beforeEach(() => {
      renderSoundEffects({ edgeStates: fillEdges([0, 6], "thread") });
    });

    test("始めから引いてあった糸の音を鳴らさないこと", () => {
      const names = listPlayedNames();

      expect(names).toEqual([]);
    });

    test("糸が真珠を通り抜けると、糸の音の代わりに真珠の音を1回鳴らすこと", () => {
      operate(fillEdges([0, 6, 18], "thread"));

      expect(listPlayedNames()).toEqual(["pearl-passed"]);
    });

    test("消した糸の音を鳴らすこと", () => {
      operate(fillEdges([6], "thread"));

      expect(listPlayedNames()).toEqual(["emptied"]);
    });

    test("前の盤面に戻したときは鳴らさず、次の操作で戻した分を鳴らさないこと", () => {
      rerender({
        edgeStates: empty,
        boardOrigin: "returned",
        progress: "playing",
      });
      operate(fillEdges([1], "cross"));

      expect(listPlayedNames()).toEqual(["cross-marked"]);
    });
  });

  describe("クリアした場合", () => {
    function clear() {
      rerender({
        edgeStates: empty,
        boardOrigin: "operated",
        progress: "clearing",
      });
    }

    test("またたく真珠に合わせて旋律の音を鳴らし、最後の真珠に和音を合わせること", () => {
      renderSoundEffects();
      clear();
      const timeline = Array.from({ length: pearlCount }, (_, order) => {
        vi.advanceTimersToNextTimer();
        return { elapsedMs: performance.now(), name: listPlayedNames()[order] };
      });
      const [first] = timeline;

      expect(
        timeline.map(({ elapsedMs, name }) => ({
          name,
          sinceFirstMs: elapsedMs - (first?.elapsedMs ?? 0),
        })),
      ).toEqual(
        Array.from({ length: pearlCount }, (_, order) => ({
          name: order === pearlCount - 1 ? "clear-chord" : "clear-step",
          sinceFirstMs:
            getPearlTwinkleStartMs(order, pearlCount) -
            getPearlTwinkleStartMs(0, pearlCount),
        })),
      );
      expect(vi.getTimerCount()).toBe(0);
    });

    test("真珠がまたたき始めるまでは鳴らさないこと", () => {
      renderSoundEffects();
      clear();
      vi.advanceTimersByTime(getPearlTwinkleStartMs(0, pearlCount) - 1);

      expect(listPlayedNames()).toEqual([]);
    });

    test("演出を飛ばすと、残りの音を鳴らさないこと", () => {
      renderSoundEffects();
      clear();
      vi.advanceTimersByTime(getPearlTwinkleStartMs(1, pearlCount));
      rerender({
        edgeStates: empty,
        boardOrigin: "operated",
        progress: "result",
      });
      act(() => {
        vi.runAllTimers();
      });

      expect(listPlayedNames()).toEqual(["clear-step", "clear-step"]);
    });

    test("演出の途中で画面を離れると、残りの音を鳴らさないこと", () => {
      renderSoundEffects();
      clear();
      unmount();
      vi.runAllTimers();

      expect(listPlayedNames()).toEqual([]);
    });

    test("動きを減らす設定では、完成した星座に和音だけをすぐ鳴らすこと", () => {
      renderSoundEffects({ reduced: true });
      clear();

      expect(listPlayedNames()).toEqual(["clear-chord"]);
    });
  });
});
