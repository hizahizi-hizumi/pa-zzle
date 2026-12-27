import { renderHook } from "@testing-library/react";

import type { GameProgress } from "@/games/play";
import type { SolitaireOperation } from "@/games/solitaire/play/use-solitaire-play";
import type { SolitaireSource } from "@/games/solitaire/puzzle/rules";
import { emptySolitaireFoundations } from "@/games/solitaire/puzzle/state";
import { useSolitaireSoundEffects } from "@/games/solitaire/ui/use-solitaire-sound-effects";
import { playSound, type SoundEffect } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
  REPEATED_SOUND_VARIATION: { pitchCents: 30, volumeRatio: 0.12 },
}));

afterEach(() => {
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
});

const stateBefore = {
  columns: [],
  stock: [],
  waste: [],
  foundations: emptySolitaireFoundations,
};

function moved(
  id: number,
  move: Extract<SolitaireOperation, { type: "moved" }>["move"],
): SolitaireOperation {
  return { id, type: "moved", move, stateBefore, isClearingMove: false };
}

function column(columnIndex: number) {
  return { pile: "column", columnIndex } as const;
}

type SoundProps = {
  operation: SolitaireOperation | null;
  progress: GameProgress;
  selectedSource: SolitaireSource | null;
};

function listPlayedSounds(): {
  name: string | undefined;
  delayMs: number | undefined;
  playbackRate: number | undefined;
}[] {
  return vi.mocked(playSound).mock.calls.map(([sound, options]) => ({
    name: (sound as SoundEffect).url.match(/([\w-]+)\.flac/)?.[1],
    delayMs: options?.delayMs,
    playbackRate: options?.playbackRate,
  }));
}

describe("useSolitaireSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    ({ rerender } = renderHook(
      ({ operation, progress, selectedSource }: SoundProps) =>
        useSolitaireSoundEffects(operation, progress, selectedSource),
      {
        initialProps: {
          operation: null,
          progress: "playing",
          selectedSource: null,
        } as SoundProps,
      },
    ));
  }

  describe("動きを減らさない設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    const arrivals = [
      [
        "1枚を列へ置くと、札が着いた所で置く音",
        moved(1, {
          kind: "transfer",
          source: { pile: "waste" },
          destination: column(0),
          cardCount: 1,
        }),
        [{ name: "card-placed", delayMs: 200, playbackRate: undefined }],
      ],
      [
        "2枚以上を列へ動かすと、動き始めに擦れる層を重ねて、着いた所で置く音",
        moved(1, {
          kind: "transfer",
          source: column(0),
          destination: column(1),
          cardCount: 3,
        }),
        [
          { name: "cards-slid", delayMs: undefined, playbackRate: undefined },
          { name: "card-placed", delayMs: 200, playbackRate: undefined },
        ],
      ],
      [
        "山札をめくると、めくり始めにめくる音",
        moved(1, { kind: "draw" }),
        [{ name: "card-drawn", delayMs: undefined, playbackRate: undefined }],
      ],
      [
        "捨て札を山札へ戻すと、束が着いた所で戻す音",
        moved(1, { kind: "recycle" }),
        [{ name: "stock-recycled", delayMs: 200, playbackRate: undefined }],
      ],
    ] as const;

    test.each(arrivals)("%sを鳴らすこと", (_, operation, expected) => {
      rerender({ operation, progress: "playing", selectedSource: null });

      expect(listPlayedSounds()).toEqual(expected);
    });

    const foundationMoves = [1, 2, 3].map((id) =>
      moved(id, {
        kind: "transfer",
        source: column(0),
        destination: { pile: "foundation" },
        cardCount: 1,
      }),
    );

    test("組札へ続けて運ぶと、2つのテイクを交互に鳴らすこと", () => {
      for (const operation of foundationMoves) {
        rerender({ operation, progress: "playing", selectedSource: null });
      }

      expect(listPlayedSounds().map(({ name }) => name)).toEqual([
        "card-founded-1",
        "card-founded-2",
        "card-founded-1",
      ]);
    });

    test("選ぶ・選ぶのをやめる操作には鳴らさないこと", () => {
      rerender({
        operation: { id: 1, type: "source-selected", source: column(0) },
        progress: "playing",
        selectedSource: column(0),
      });
      rerender({
        operation: { id: 2, type: "source-deselected", source: column(0) },
        progress: "playing",
        selectedSource: null,
      });

      expect(listPlayedSounds()).toEqual([]);
    });

    test("選んだ札が置けない山に当たると、当たった所で置けない音を鳴らすこと", () => {
      rerender({
        operation: { id: 1, type: "invalid", pile: column(1) },
        progress: "playing",
        selectedSource: column(0),
      });

      expect(listPlayedSounds()).toEqual([
        { name: "placement-rejected", delayMs: 128, playbackRate: undefined },
      ]);
    });

    test("クリアすると、組札が照るたびに高さを上げて4回鳴らし、照らし終えた所で仕上げの音を鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing", selectedSource: null });

      expect(listPlayedSounds()).toEqual([
        { name: "clear-chime", delayMs: 260, playbackRate: 1 },
        { name: "clear-chime", delayMs: 400, playbackRate: 2 ** (2 / 12) },
        { name: "clear-chime", delayMs: 540, playbackRate: 2 ** (4 / 12) },
        { name: "clear-chime", delayMs: 680, playbackRate: 2 ** (6 / 12) },
        { name: "clear-finish", delayMs: 980, playbackRate: undefined },
      ]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("札を置く音を、着くのを待たずに鳴らすこと", () => {
      rerender({
        operation: moved(1, {
          kind: "transfer",
          source: { pile: "waste" },
          destination: column(0),
          cardCount: 1,
        }),
        progress: "playing",
        selectedSource: null,
      });

      expect(listPlayedSounds()).toEqual([
        { name: "card-placed", delayMs: 0, playbackRate: undefined },
      ]);
    });

    test("置けない山を押すと、すぐに山の縁を太くするので、音も待たずに鳴らすこと", () => {
      rerender({
        operation: { id: 1, type: "invalid", pile: column(1) },
        progress: "playing",
        selectedSource: column(0),
      });

      expect(listPlayedSounds()).toEqual([
        { name: "placement-rejected", delayMs: 0, playbackRate: undefined },
      ]);
    });

    test("クリアすると、仕上げの音だけを鳴らすこと", () => {
      rerender({ operation: null, progress: "clearing", selectedSource: null });

      expect(listPlayedSounds()).toEqual([
        { name: "clear-finish", delayMs: undefined, playbackRate: undefined },
      ]);
    });
  });
});
