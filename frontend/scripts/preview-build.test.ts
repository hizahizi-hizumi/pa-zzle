import { isPreviewBuild } from "./preview-build";

describe("isPreviewBuild", () => {
  test.each([
    ["本番にするブランチ main", "main"],
    ["本番にするブランチ release", "release"],
    ["ブランチの分からないビルド", undefined],
    ["ブランチ名が空のビルド", ""],
  ])("%s をプレビューとみなさないこと", (_, branch) => {
    const isPreview = isPreviewBuild(branch);

    expect(isPreview).toBe(false);
  });

  test("本番にしないブランチのビルドをプレビューとみなすこと", () => {
    const isPreview = isPreviewBuild("fix/release-notes");

    expect(isPreview).toBe(true);
  });
});
