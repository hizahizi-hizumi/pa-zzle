/** 影のずれ・ぼかし・濃さは、CSS の `shadow-recess-*` と揃える。ずれとぼかしは画面の px。 */
export const playRecessDepths = {
  deep: { offset: 3, blur: 2.8, shade: 0.3 },
  shallow: { offset: 1.8, blur: 1.6, shade: 0.3 },
  ink: { offset: 1.8, blur: 1.8, shade: 0.62 },
} as const;

/** 右下の縁の光のずれが、影のずれの何倍か。 */
export const PLAY_RECESS_RIM_RATIO = 0.45;
