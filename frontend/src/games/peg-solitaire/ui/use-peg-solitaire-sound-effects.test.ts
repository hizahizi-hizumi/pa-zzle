import { renderHook } from "@testing-library/react";

import type { PegSolitaireOperation } from "@/games/peg-solitaire/play/use-peg-solitaire-play";
import { usePegSolitaireSoundEffects } from "@/games/peg-solitaire/ui/use-peg-solitaire-sound-effects";
import type { GameProgress } from "@/games/play";
import { playSound } from "@/lib/audio/sound-effects";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(() => {
  vi.mocked(playSound).mockClear();
  vi.unstubAllGlobals();
});

type SoundProps = {
  operation: PegSolitaireOperation | null;
  progress: GameProgress;
};

const jump = { from: 0, over: 1, to: 2 };
const jumped: PegSolitaireOperation = {
  id: 1,
  type: "jumped",
  jump,
  dragged: false,
};

/** 鳴らす時刻の順に並べる。 */
function listPlayedSounds(): (string | undefined)[] {
  return vi
    .mocked(playSound)
    .mock.calls.map(([{ url }, options]) => ({
      name: url.match(/([\w-]+)\.flac/)?.[1],
      delayMs: options?.delayMs ?? 0,
    }))
    .sort((left, right) => left.delayMs - right.delayMs)
    .map(({ name }) => name);
}

describe("usePegSolitaireSoundEffects", () => {
  let rerender: (props: SoundProps) => void;

  function renderSoundEffects(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced }) as MediaQueryList),
    );
    ({ rerender } = renderHook<void, SoundProps>(
      ({ operation, progress }) =>
        usePegSolitaireSoundEffects(operation, progress),
      { initialProps: { operation: null, progress: "playing" } },
    ));
  }

  const operationCases: readonly [
    string,
    PegSolitaireOperation,
    readonly string[],
  ][] = [
    ["押して跳ばす", jumped, ["landed", "removed"]],
    ["引いて跳ばす", { ...jumped, dragged: true }, ["landed", "removed"]],
    [
      "跳べない穴を押す",
      { id: 1, type: "rejected", from: 0, to: 3 },
      ["refused"],
    ],
    [
      "引いて跳べない穴で離す",
      { id: 1, type: "returned", holeIndex: 0, refused: true },
      ["refused"],
    ],
    [
      "引いて元の穴か盤の外で離す",
      { id: 1, type: "returned", holeIndex: 0, refused: false },
      [],
    ],
    ["ペグを選ぶ", { id: 1, type: "peg-selected", holeIndex: 0 }, []],
    ["選ぶのをやめる", { id: 1, type: "peg-deselected", holeIndex: 0 }, []],
  ];

  describe("動かす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(false);
    });

    test.each(operationCases)(
      "%sと、その操作の音だけを鳴らすこと",
      (_, operation, expected) => {
        rerender({ operation, progress: "playing" });

        const sounds = listPlayedSounds();

        expect(sounds).toEqual(expected);
      },
    );

    test("最後の1手では、跳ぶ音の後に、集まるペグの音、仕上げの和音、着く音を鳴らすこと", () => {
      rerender({ operation: jumped, progress: "clearing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual([
        "landed",
        "removed",
        ...Array.from({ length: 5 }, () => "clear-step"),
        "clear-chord",
        "landed",
      ]);
    });
  });

  describe("動きを減らす設定の場合", () => {
    beforeEach(() => {
      renderSoundEffects(true);
    });

    test("跳べない穴を押すと、断る音を鳴らすこと", () => {
      rerender({
        operation: { id: 1, type: "rejected", from: 0, to: 3 },
        progress: "playing",
      });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["refused"]);
    });

    test("最後の1手では、跳ぶ音の後に仕上げの和音だけを鳴らすこと", () => {
      rerender({ operation: jumped, progress: "clearing" });

      const sounds = listPlayedSounds();

      expect(sounds).toEqual(["landed", "removed", "clear-chord"]);
    });
  });
});
