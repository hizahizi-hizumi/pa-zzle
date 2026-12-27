import { isPreviewBuild } from "./preview-build";

describe("isPreviewBuild", () => {
  test.each([
    ["本番にするブランチ release", "release"],
    ["ブランチの分からないビルド", undefined],
    ["ブランチ名が空のビルド", ""],
  ])("%s をプレビューとみなさないこと", (_, branch) => {
    const isPreview = isPreviewBuild(branch);

    expect(isPreview).toBe(false);
  });

  test.each([
    ["main", "main"],
    ["作業ブランチ", "fix/release-notes"],
  ])(
    "本番にしないブランチ（%s）のビルドをプレビューとみなすこと",
    (_, branch) => {
      const isPreview = isPreviewBuild(branch);

      expect(isPreview).toBe(true);
    },
  );
});
