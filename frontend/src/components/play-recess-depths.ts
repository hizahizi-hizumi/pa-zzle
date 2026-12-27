/** ずれとぼかしは画面の px。`deep` と `shallow` は、CSS の `shadow-recess-deep` と `shadow-recess` に揃える。`ink` は濃い面の穴に使い、CSS には同じ影が無い。 */
export const playRecessDepths = {
  deep: { offset: 3, blur: 2.8, shade: 0.3 },
  shallow: { offset: 1.8, blur: 1.6, shade: 0.3 },
  ink: { offset: 1.8, blur: 1.8, shade: 0.62 },
} as const;

/** 右下の縁の光のずれが、影のずれの何倍か。 */
export const PLAY_RECESS_RIM_RATIO = 0.45;
