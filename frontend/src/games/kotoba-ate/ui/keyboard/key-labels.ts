export const KOTOBA_ATE_KEY_LABELS = {
  changeForm: "゛゜小",
  erase: "消す",
  submit: "決定",
} as const;

export type KotobaAteActionKeyName = keyof typeof KOTOBA_ATE_KEY_LABELS;
