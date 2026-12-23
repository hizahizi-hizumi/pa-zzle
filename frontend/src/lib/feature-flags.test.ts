import { _private } from "@/lib/feature-flags";

describe("isFeatureShown", () => {
  test.each([
    ["本番に出す機能を、本番で出すこと", true, false, true],
    ["本番に出さない機能を、本番で隠すこと", false, false, false],
    [
      "本番に出さない機能を、プレビューと開発サーバーで出すこと",
      false,
      true,
      true,
    ],
  ])("%s", (_, isReleased, showsUnreleased, expected) => {
    const isShown = _private.isFeatureShown(isReleased, showsUnreleased);

    expect(isShown).toBe(expected);
  });
});
