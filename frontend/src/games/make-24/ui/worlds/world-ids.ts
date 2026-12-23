export const make24WorldIds = ["a", "b", "c", "d", "e", "f"] as const;

export type Make24WorldId = (typeof make24WorldIds)[number];

/** `now` は、切り替えを出したまま今の画面を見せる。 */
export type Make24WorldChoice = Make24WorldId | "now";

export const make24WorldChoices: readonly Make24WorldChoice[] = [
  "now",
  ...make24WorldIds,
];

export function isMake24WorldChoice(
  value: string | null,
): value is Make24WorldChoice {
  return make24WorldChoices.some((choice) => choice === value);
}
