import { getBridgeSound } from "@/games/bridges/ui/use-bridges-sound-effects";

function readSoundName(url: string): string {
  return url.split("/").at(-1) ?? "";
}

describe("getBridgeSound", () => {
  test.each([
    ["1本目を架けると、架ける音", 0, 1, "bridge-placed.flac"],
    ["2本目を架けると、2本目の音", 1, 2, "bridge-doubled.flac"],
    ["2本を一度に架けると、2本目の音", 0, 2, "bridge-doubled.flac"],
    ["2本とも外すと、外す音", 2, 0, "bridge-removed.flac"],
    ["1本だけ外すと、外す音", 2, 1, "bridge-removed.flac"],
  ] as const)("%sを鳴らすこと", (_, previousCount, count, expected) => {
    const sound = getBridgeSound(previousCount, count);

    expect(readSoundName(sound.url)).toBe(expected);
  });
});
