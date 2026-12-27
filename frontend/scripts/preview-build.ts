// 本番になりうるブランチが1つでも抜けると、そのブランチの本番のビルドに未完成の機能が出る。
const productionBranches: readonly string[] = ["main", "release"];

export function isPreviewBuild(branch: string | undefined): boolean {
  if (!branch) return false;
  return !productionBranches.includes(branch);
}
