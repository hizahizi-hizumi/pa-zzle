import { CHANGE_KANA_FORM_INPUT_LABEL } from "@/games/play-vocabulary";

export const KOTOBA_ATE_KEY_LABELS = {
  changeForm: CHANGE_KANA_FORM_INPUT_LABEL,
  erase: "消す",
  submit: "決定",
} as const;

export type KotobaAteActionKeyName = keyof typeof KOTOBA_ATE_KEY_LABELS;
